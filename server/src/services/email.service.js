const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');
const templates = require('./emailTemplates');
const { Resend } = require('resend');

let transporter;
let resend;

if (process.env.EMAIL_PROVIDER_API_KEY) {
    resend = new Resend(process.env.EMAIL_PROVIDER_API_KEY);
}

const initTransporter = async () => {
    // Determine if we should use ethereal (demo) or a real SMTP provider
    if (process.env.SMTP_HOST?.includes('ethereal') && process.env.SMTP_USER === 'demo_user@ethereal.email') {
        const testAccount = await nodemailer.createTestAccount();
        transporter = nodemailer.createTransport({
            host: "smtp.ethereal.email",
            port: 587,
            secure: false, // true for 465, false for other ports
            auth: {
                user: testAccount.user,
                pass: testAccount.pass,
            },
        });
        logger.info('✉️ Ethereal Test Account Auto-Created!');
    } else {
        // PRODUCTION SETUP
        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'smtp.sendgrid.net', // Default to SendGrid or similar
            port: process.env.SMTP_PORT || 587,
            secure: process.env.SMTP_SECURE === 'true', // true for 465
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });
        logger.info('✉️ Production SMTP Transport Initialized');
    }
};

initTransporter();

const crypto = require('crypto');
const WorkflowToken = require('../modules/workflow/workflowToken.model');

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

const sendEmail = async (to, subject, html) => {
    if (process.env.NODE_ENV === 'test') {
        return { messageId: 'test-mock-id' };
    }
    try {
        const fromEmail = process.env.EMAIL_FROM || process.env.SMTP_USER || 'noreply@orbit.com';
        
        if (resend) {
            const data = await resend.emails.send({
                from: `ORBIT <${fromEmail}>`,
                to: [to],
                subject: subject,
                html: html,
            });
            logger.info(`✉️ Email Delivered to ${to} via Resend. ID: ${data.id}`);
            return data;
        } else {
            if (!transporter) await initTransporter();
            
            const mailOptions = {
                from: `"ORBIT" <${fromEmail}>`,
                to,
                subject,
                html
            };

            const info = await transporter.sendMail(mailOptions);
            
            if (process.env.SMTP_HOST?.includes('ethereal')) {
                logger.info(`✉️ Demo Email Sent to ${to}. Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
            } else {
                logger.info(`✉️ Email Delivered to ${to}. Message ID: ${info.messageId}`);
            }
            return info;
        }
    } catch (error) {
        logger.error(`Failed to send email to ${to}: ${error.message}`);
        if (process.env.NODE_ENV === 'development') {
            logger.warn(`[DEV] Continuing despite email dispatch failure: ${error.message}`);
            return { messageId: 'dev-mock-id', error: error.message };
        }
        throw error;
    }
};

const sendApprovalRequestEmail = async (to, user, workflow, level) => {
    const approveToken = await generateApprovalToken(workflow._id, level, 'APPROVE', user._id);
    const rejectToken = await generateApprovalToken(workflow._id, level, 'REJECT', user._id);

    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const apiUrl = process.env.API_BASE_URL || (process.env.PORT ? `http://localhost:${process.env.PORT}` : 'http://localhost:5000');
    
    const approveUrl = `${apiUrl}/api/workflows/${workflow._id}/email-action?token=${approveToken}`;
    const rejectUrl = `${apiUrl}/api/workflows/${workflow._id}/email-action?token=${rejectToken}`;

    const html = templates.getApprovalRequestTemplate(user, workflow, approveUrl, rejectUrl, appUrl);

    return sendEmail(to, `Action Required: ${workflow.title}`, html);
};

const sendApprovalConfirmedEmail = async (to, user, workflow, action) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const html = templates.getApprovalConfirmedTemplate(user, workflow, appUrl, action);
    return sendEmail(to, `Workflow ${action === 'APPROVE' ? 'Approved' : 'Rejected'}: ${workflow.title}`, html);
};

const sendReminderEmail = async (to, user, workflow) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const html = templates.getReminderTemplate(user, workflow, appUrl);
    return sendEmail(to, `Reminder: Pending Action Required for ${workflow.title}`, html);
};

const sendPasswordResetEmail = async (to, user, token) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetUrl = `${appUrl}/reset-password?token=${token}`;
    const html = templates.getPasswordResetTemplate(user, resetUrl);
    return sendEmail(to, 'Password Reset Request', html);
};

const sendInvitationEmail = async (to, orgName, token) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const inviteUrl = `${appUrl}/join?token=${token}`;
    const html = templates.getInvitationTemplate(to, orgName, inviteUrl);
    return sendEmail(to, `You are invited to join ${orgName}`, html);
};

const sendOrganizationInviteEmail = async (to, { orgName, adminName, role, token }) => {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const inviteUrl = `${appUrl}/join?token=${token}`;
    const html = templates.getRealInvitationTemplate(orgName, adminName, role, inviteUrl);
    return sendEmail(to, `You are invited to join ${orgName}`, html);
};

module.exports = {
    sendEmail,
    generateApprovalToken,
    sendApprovalRequestEmail,
    sendApprovalConfirmedEmail,
    sendReminderEmail,
    sendPasswordResetEmail,
    sendInvitationEmail,
    sendOrganizationInviteEmail
};
