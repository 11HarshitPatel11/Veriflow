const cron = require('node-cron');
const Workflow = require('../modules/workflow/workflow.model');
const User = require('../modules/auth/user.model');
const Notification = require('../modules/notification/notification.model');
const { sendApprovalRequestEmail } = require('../services/email.service');
const logger = require('../utils/logger');
const { WorkflowStates } = require('../modules/workflow/workflow.engine');

const initCronJobs = () => {
    logger.info('🕒 Initializing Background Jobs...');

    // Runs every day at 09:00 AM to send reminders for pending approvals
    cron.schedule('0 9 * * *', async () => {
        logger.info('Running daily pending approvals reminder job...');
        try {
            // Find workflows that are submitted and waiting for approval
            const workflows = await Workflow.find({ status: WorkflowStates.APPROVAL.SUBMITTED });
            if (!workflows.length) {
                logger.info('No pending approval workflows found.');
                return;
            }

            // Group workflows by orgId and pending role to eliminate N+1 queries
            const groupMap = new Map(); // key: "orgId:role", value: [workflow]
            for (const workflow of workflows) {
                const pendingStep = workflow.approvalSteps.find(step => step.status === 'PENDING');
                if (pendingStep) {
                    const key = `${workflow.orgId.toString()}:${pendingStep.role}`;
                    if (!groupMap.has(key)) {
                        groupMap.set(key, { orgId: workflow.orgId, role: pendingStep.role, workflows: [] });
                    }
                    groupMap.get(key).workflows.push({ workflow, level: pendingStep.level });
                }
            }

            // Batch query users per unique orgId and role group
            for (const group of groupMap.values()) {
                const users = await User.find({
                    'organizations.orgId': group.orgId,
                    'organizations.role': { $in: [group.role, 'ADMIN'] }
                }).populate('delegatedTo');

                const recipients = [];
                users.forEach(u => {
                    recipients.push(u);
                    if (u.delegationActive && u.delegatedTo) {
                        recipients.push(u.delegatedTo);
                    }
                });

                // Batch create notifications and trigger reminder emails
                for (const item of group.workflows) {
                    const notifications = recipients.map(u => ({
                        userId: u._id,
                        orgId: group.orgId,
                        message: `Reminder: You have a pending approval request: ${item.workflow.title}`,
                        type: 'ACTION_REQUIRED',
                        link: `/workflows/${item.workflow._id}`
                    }));

                    if (notifications.length > 0) {
                        await Notification.insertMany(notifications).catch(e => logger.error(`Batch notification error: ${e.message}`));
                    }

                    for (const u of recipients) {
                        await sendApprovalRequestEmail(u.email, u, item.workflow, item.level)
                            .catch(e => logger.error(`Batch approval email error: ${e.message}`));
                    }
                }
            }

            logger.info('Daily pending approvals reminder job completed successfully.');
        } catch (error) {
            logger.error(`Cron job failed: ${error.message}`);
        }
    });
};

module.exports = { initCronJobs };
