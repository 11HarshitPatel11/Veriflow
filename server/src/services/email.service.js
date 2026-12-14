const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Resend } = require('resend');
const logger = require('../utils/logger');
const templates = require('./emailTemplates');
const WorkflowToken = require('../modules/workflow/workflowToken.model');
const emailQueueModule = require('../queues/email.queue');

let resendClient = null;

// In-memory idempotency cache for direct dispatch mode (fallback/dev/test)
const directIdempotencyCache = new Map();
const IDEMPOTENCY_TTL_MS = 15 * 60 * 1000; // 15 minutes

const cleanupIdempotencyCache = () => {
    const now = Date.now();
    for (const [key, timestamp] of directIdempotencyCache.entries()) {
        if (now - timestamp > IDEMPOTENCY_TTL_MS) {
            directIdempotencyCache.delete(key);
        }
    }
};

const getResendClient = () => {
    if (!resendClient) {
        const apiKey = process.env.RESEND_API_KEY || process.env.EMAIL_PROVIDER_API_KEY;
        if (apiKey) {
            resendClient = new Resend(apiKey);
        }
    }
    return resendClient;
};

const getDriver = () => {
    if (process.env.EMAIL_DRIVER) {
        return process.env.EMAIL_DRIVER.toLowerCase();
    }
    if (process.env.NODE_ENV === 'production') {
        return 'resend';
    }
    // Default development driver is 'log'
    return 'log';
};

const redactTokens = (str) => {
    if (typeof str !== 'string') return str;
    return str
        .replace(/token=([a-zA-Z0-9_\-\.]+)/gi, 'token=[REDACTED]')
        .replace(/eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g, '[REDACTED_JWT]');
};

const generateIdempotencyKey = (to, subject, html, customKey) => {
    if (customKey) return `email:${customKey}`;
    const hash = crypto.createHash('sha256')
        .update(`${to}:${subject}:${html}`)
        .digest('hex')
        .substring(0, 32);
    return `email:${to}:${hash}`;
};

const formatFromAddress = (rawFrom = process.env.EMAIL_FROM) => {
    const trimmed = typeof rawFrom === 'string' ? rawFrom.trim() : '';
    const value = trimmed || 'noreply@veriflow.com';
    if (value.includes('<') && value.includes('>')) {
        return value;
    }
    return `Veriflow <${value}>`;
};

/**
 * Direct email dispatcher executing the configured driver
 */
const dispatchEmail = async ({ to, subject, html, idempotencyKey }) => {
    // Idempotency check for direct dispatch
    if (idempotencyKey) {
        cleanupIdempotencyCache();
        if (directIdempotencyCache.has(idempotencyKey)) {
            logger.info(`[Email] Deduplicated send request for idempotency key: ${idempotencyKey}`);
            return { id: idempotencyKey, status: 'deduplicated', driver: 'idempotent' };
        }
        directIdempotencyCache.set(idempotencyKey, Date.now());
    }

    const driver = getDriver();
    const formattedFrom = formatFromAddress();
    const angleMatch = formattedFrom.match(/<([^>]+)>/);
    const bareFromEmail = angleMatch ? angleMatch[1].trim() : formattedFrom;

    try {
        if (driver === 'resend') {
            const client = getResendClient();
            if (!client) {
                logger.warn('[Email:Resend] RESEND_API_KEY is not configured. Falling back to log driver.');
                return dispatchEmailViaLog({ to, subject, html });
            }
            const data = await client.emails.send({
                from: formattedFrom,
                to: [to],
                subject: subject,
                html: html
            });
            logger.info(`✉️ Email Delivered to ${to} via Resend. ID: ${data?.data?.id || data?.id}`);
            return { id: data?.data?.id || data?.id, driver: 'resend', status: 'sent' };
        }

        if (driver === 'mailpit') {
            const mailpitHost = process.env.MAILPIT_HOST || '127.0.0.1';
            const mailpitPort = process.env.MAILPIT_PORT || '8025';
            const url = `http://${mailpitHost}:${mailpitPort}/api/v1/send`;

            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    From: { Email: bareFromEmail, Name: 'Veriflow' },
                    To: [{ Email: to }],
                    Subject: subject,
                    HTML: html
                })
            });

            if (!response.ok) {
                throw new Error(`Mailpit API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            logger.info(`✉️ Email Delivered to Mailpit for ${to}. ID: ${data?.ID || 'ok'}`);
            return { id: data?.ID, driver: 'mailpit', status: 'sent' };
        }

        // Default: log driver
        return dispatchEmailViaLog({ to, subject, html });
    } catch (error) {
        logger.error(`Failed to send email to ${to}: ${error.message}`);
        if (process.env.NODE_ENV === 'development') {
            logger.warn(`[DEV] Continuing despite email dispatch failure: ${error.message}`);
            return { status: 'failed_dev_bypass', error: error.message };
        }
        throw error;
    }
};

const dispatchEmailViaLog = ({ to, subject, html }) => {
    const sanitizedHtml = redactTokens(html);
    logger.info(`✉️ [EMAIL_DRIVER=log] To: ${to} | Subject: "${subject}"\n--- Redacted Email Body ---\n${sanitizedHtml}\n----------------------------`);
    if (process.env.NODE_ENV === 'development') {
        const match = html.match(/href="([^"]+)"/);
        if (match) {
            logger.info(`🔗 [DEV LINK] Action URL: ${match[1]}`);
        }
    }
    return { id: `log-${Date.now()}`, driver: 'log', status: 'logged' };
};

/**
 * Top-level sendEmail: generates idempotency key, enqueues via BullMQ if available, otherwise dispatches directly
 */
const sendEmail = async (to, subject, html, options = {}) => {
    const idempotencyKey = options.idempotencyKey
        ? generateIdempotencyKey(to, subject, html, options.idempotencyKey)
        : generateIdempotencyKey(to, subject, html);

    if (process.env.NODE_ENV === 'test' && !options.forceSend && !options.bypassTestMock) {
        testEmailQueue.push({ to, subject, html, options, idempotencyKey });
        // Idempotency check in test mode
        if (directIdempotencyCache.has(idempotencyKey)) {
            return { messageId: idempotencyKey, status: 'deduplicated' };
        }
        directIdempotencyCache.set(idempotencyKey, Date.now());
        return { messageId: 'test-mock-id', status: 'mocked', idempotencyKey };
    }

    const queue = emailQueueModule.getEmailQueue();
    if (queue) {
        let workerActive = emailQueueModule.isEmailWorkerRunning();
        if (!workerActive && typeof queue.getWorkersCount === 'function') {
            try {
                const workersCount = await queue.getWorkersCount();
                workerActive = workersCount > 0;
            } catch {
                workerActive = false;
            }
        }

        if (!workerActive) {
            logger.warn('[EmailQueue] No active email worker detected; falling back to direct dispatch.');
            return dispatchEmail({ to, subject, html, idempotencyKey });
        }

        try {
            // Using BullMQ jobId for guaranteed at-most-once delivery / deduplication
            const jobId = emailQueueModule.sanitizeJobId(idempotencyKey);
            const job = await queue.add('sendEmail', { to, subject, html, idempotencyKey }, { jobId });
            logger.info(`[EmailQueue] Enqueued email job ${job.id} for ${to} (idempotency: ${idempotencyKey})`);
            return { jobId: job.id, status: 'enqueued', idempotencyKey };
        } catch (err) {
            logger.warn(`[EmailQueue] Failed to enqueue job: ${err.message}. Falling back to direct dispatch.`);
        }
    }

    // Direct dispatch fallback if queue is not initialized or failed
    return dispatchEmail({ to, subject, html, idempotencyKey });
};

const generateApprovalToken = async (workflowId, level, action, userId, ttlMs = 7 * 24 * 60 * 60 * 1000) => {
    const rawSecret = crypto.randomBytes(32).toString('hex');
    const token = jwt.sign(
        { workflowId, level, action, userId, nonce: rawSecret },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
    );

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + ttlMs);

    await WorkflowToken.create({
        tokenHash,
        workflowId,
        level,
        action,
        approverUserId: userId,
        expiresAt
    });

    return token;
};

const sendApprovalRequestEmail = async (to, user, workflow, level) => {
    const approveToken = await generateApprovalToken(workflow._id, level, 'APPROVE', user._id);
    const rejectToken = await generateApprovalToken(workflow._id, level, 'REJECT', user._id);

    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const apiUrl = process.env.API_BASE_URL || (process.env.PORT ? `http://localhost:${process.env.PORT}` : 'http://localhost:5000');
    
    const approveUrl = `${apiUrl}/api/workflows/${workflow._id}/email-action?token=${approveToken}`;
    const rejectUrl = `${apiUrl}/api/workflows/${workflow._id}/email-action?token=${rejectToken}`;

    const html = templates.getApprovalRequestTemplate(user, workflow, approveUrl, rejectUrl, appUrl);

    return sendEmail(to, `Action Required: ${workflow.title}`, html, {
        idempotencyKey: `approval-req:${workflow._id}:${level}:${user._id}`
    });
};

const sendApprovalConfirmedEmail = async (to, user, workflow, action) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const html = templates.getApprovalConfirmedTemplate(user, workflow, appUrl, action);
    return sendEmail(to, `Workflow ${action === 'APPROVE' ? 'Approved' : 'Rejected'}: ${workflow.title}`, html, {
        idempotencyKey: `approval-conf:${workflow._id}:${action}`
    });
};

const sendReminderEmail = async (to, user, workflow) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const html = templates.getReminderTemplate(user, workflow, appUrl);
    return sendEmail(to, `Reminder: Pending Action Required for ${workflow.title}`, html, {
        idempotencyKey: `reminder:${workflow._id}:${user._id}:${new Date().toISOString().slice(0, 10)}`
    });
};

const sendPasswordResetEmail = async (to, user, token) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetUrl = `${appUrl}/reset-password?token=${token}`;
    const html = templates.getPasswordResetTemplate(user, resetUrl);
    return sendEmail(to, 'Password Reset Request', html, {
        idempotencyKey: `pw-reset:${user._id}:${token.slice(-16)}`
    });
};

const sendInvitationEmail = async (to, orgName, token) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const inviteUrl = `${appUrl}/join?token=${token}`;
    const html = templates.getInvitationTemplate(to, orgName, inviteUrl);
    return sendEmail(to, `You are invited to join ${orgName}`, html, {
        idempotencyKey: `invite:${to}:${token.slice(-16)}`
    });
};

const sendOrganizationInviteEmail = async (to, { orgName, adminName, role, token }) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const inviteUrl = `${appUrl}/join?token=${token}`;
    const html = templates.getRealInvitationTemplate(orgName, adminName, role, inviteUrl);
    return sendEmail(to, `You are invited to join ${orgName}`, html, {
        idempotencyKey: `org-invite:${to}:${token.slice(-16)}`
    });
};

const sendVerificationEmail = async (to, { name, token }) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const verifyUrl = `${appUrl}/verify-email?token=${token}`;
    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #0f172a;">Verify your email address</h2>
        <p>Hello ${name || 'there'},</p>
        <p>Welcome to Veriflow. Please verify your email address to unlock full access to workspaces and invitations.</p>
        <div style="margin: 25px 0;">
            <a href="${verifyUrl}" style="background-color: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Verify Email</a>
        </div>
        <p style="color: #64748b; font-size: 14px;">This link will expire in 24 hours. If you did not create a Veriflow account, please ignore this email.</p>
    </div>
    `;
    return sendEmail(to, 'Verify your email address - Veriflow', html, {
        idempotencyKey: `verify:${to}:${token.slice(-16)}`
    });
};

const sendNewDeviceLoginEmail = async (to, { name, userAgent, ip, time }) => {
    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #0f172a;">New sign-in to your Veriflow account</h2>
        <p>Hello ${name || 'there'},</p>
        <p>We noticed a new sign-in to your account from a device or location we haven't seen recently:</p>
        <ul>
            <li><strong>Device / Browser:</strong> ${userAgent || 'Unknown'}</li>
            <li><strong>IP Address:</strong> ${ip || 'Unknown'}</li>
            <li><strong>Time:</strong> ${time || new Date().toUTCString()}</li>
        </ul>
        <p style="color: #64748b; font-size: 14px;">If this was you, you can ignore this email. If you did not sign in, please change your password immediately and revoke active sessions in Settings > Security.</p>
    </div>
    `;
    return sendEmail(to, 'Security Alert: New sign-in to your Veriflow account', html, {
        idempotencyKey: `new-device:${to}:${Date.now()}`
    });
};

const sendPasswordChangedEmail = async (to, { name, time, ip }) => {
    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #0f172a;">Your password was changed</h2>
        <p>Hello ${name || 'there'},</p>
        <p>This is a confirmation that the password for your Veriflow account was changed successfully on ${time || new Date().toUTCString()} from IP ${ip || 'Unknown'}.</p>
        <p>All other active sessions have been automatically logged out for your security.</p>
        <p style="color: #ef4444; font-size: 14px;">If you did not make this change, please reset your password immediately or contact support.</p>
    </div>
    `;
    return sendEmail(to, 'Security Notice: Your Veriflow password was changed', html, {
        idempotencyKey: `pwd-changed:${to}:${Date.now()}`
    });
};

const sendRegistrationAttemptEmail = async (to, { name, time, ip }) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #0f172a;">Sign-up attempt with your email address</h2>
        <p>Hello ${name || 'there'},</p>
        <p>Someone recently attempted to create a new Veriflow account using your email address (${to}) on ${time || new Date().toUTCString()} from IP ${ip || 'Unknown'}.</p>
        <p>Since you already have an account, no new account was created.</p>
        <p>If this was you, you can <a href="${appUrl}/login" style="color: #6366f1; text-decoration: underline;">sign in here</a> or <a href="${appUrl}/forgot-password" style="color: #6366f1; text-decoration: underline;">reset your password</a> if you have forgotten it.</p>
        <p style="color: #64748b; font-size: 14px;">If you did not attempt this registration, you can safely ignore this email. Your existing account remains secure.</p>
    </div>
    `;
    return sendEmail(to, 'Security Notice: Registration attempt for your Veriflow account', html, {
        idempotencyKey: `reg-attempt:${to}:${Date.now()}`
    });
};

let testEmailQueue = [];
const _getTestEmailQueue = () => testEmailQueue;
const _clearTestEmailQueue = () => { testEmailQueue = []; };

const _clearIdempotencyCacheForTesting = () => {
    directIdempotencyCache.clear();
    testEmailQueue = [];
};

const processEmailJob = async (job) => {
    logger.info(`[Worker] Processing email job ${job.id} (${job.name}) for ${job.data?.to}`);
    if (job.data?.workflow && job.data?.action) {
        return await sendApprovalConfirmedEmail(
            job.data.to,
            job.data.user,
            job.data.workflow,
            job.data.action
        );
    }
    if (job.data?.workflow && job.data?.level) {
        return await sendApprovalRequestEmail(
            job.data.to,
            job.data.user,
            job.data.workflow,
            job.data.level
        );
    }
    return await dispatchEmail(job.data);
};

module.exports = {
    sendEmail,
    dispatchEmail,
    formatFromAddress,
    processEmailJob,
    redactTokens,
    generateIdempotencyKey,
    generateApprovalToken,
    sendApprovalRequestEmail,
    sendApprovalConfirmedEmail,
    sendReminderEmail,
    sendPasswordResetEmail,
    sendInvitationEmail,
    sendOrganizationInviteEmail,
    sendVerificationEmail,
    sendNewDeviceLoginEmail,
    sendPasswordChangedEmail,
    sendRegistrationAttemptEmail,
    _clearIdempotencyCacheForTesting,
    _getTestEmailQueue,
    _clearTestEmailQueue
};
