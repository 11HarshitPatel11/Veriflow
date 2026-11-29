const Notification = require('./notification.model');
const User = require('../auth/user.model');
const { sendEmail, sendApprovalRequestEmail, sendApprovalConfirmedEmail } = require('../../services/email.service');
const logger = require('../../utils/logger');

const notifyRole = async (orgId, role, message, link, type = 'INFO', workflow = null, level = null) => {
    try {
        const users = await User.find({ "organizations.orgId": orgId, "organizations.role": { $in: [role, 'ADMIN'] } }).populate('delegatedTo');
        let finalUsers = [];
        
        users.forEach(user => {
            finalUsers.push(user);
            // Leave delegation logic
            if (user.delegationActive && user.delegatedTo) {
                finalUsers.push(user.delegatedTo);
            }
        });

        const notifications = finalUsers.map(u => ({
            userId: u._id, orgId, message, type, link
        }));
        if (notifications.length > 0) {
            await Notification.insertMany(notifications);
        }

        // External Integrations
        if (workflow) {
            // Email Approvals
            for (const u of finalUsers) {
                if (type === 'ACTION_REQUIRED' && level) {
                    await sendApprovalRequestEmail(u.email, u, workflow, level).catch(e => logger.error(`Approval Email Error: ${e.message}`));
                } else {
                    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
                    const html = `<div style="font-family:sans-serif;padding:20px;max-width:600px;margin:0 auto;border:1px solid #eaeaea;"><p>Hello ${u.name},</p><p>${message}</p><p><a href="${appUrl}${link}" style="display:inline-block;padding:10px 20px;background:#4f46e5;color:#fff;text-decoration:none;border-radius:4px;">View Details</a></p></div>`;
                    await sendEmail(u.email, `Veriflow Notification`, html).catch(e => logger.error(`Email Error: ${e.message}`));
                }
            }
        }
    } catch (err) {
        logger.error(`Notification Error in notifyRole: ${err.message}`);
    }
};

const notifyUser = async (userId, orgId, message, link, type = 'INFO', workflow = null, action = null) => {
    try {
        await Notification.create({ userId, orgId, message, type, link });
        const user = await User.findById(userId);
        if (user) {
            if (workflow && (action === 'APPROVE' || action === 'REJECT')) {
                await sendApprovalConfirmedEmail(user.email, user, workflow, action).catch(e => logger.error(`Confirm Email Error: ${e.message}`));
            } else {
                const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
                const html = `<div style="font-family:sans-serif;padding:20px;max-width:600px;margin:0 auto;border:1px solid #eaeaea;"><p>Hello ${user.name},</p><p>${message}</p><p><a href="${appUrl}${link}" style="display:inline-block;padding:10px 20px;background:#4f46e5;color:#fff;text-decoration:none;border-radius:4px;">View Dashboard</a></p></div>`;
                await sendEmail(user.email, `Veriflow Notification: ${type}`, html).catch(e => logger.error(`Email Error: ${e.message}`));
            }
        }
    } catch (err) {
        logger.error(`Notification Error in notifyUser: ${err.message}`);
    }
};

module.exports = { notifyRole, notifyUser };
