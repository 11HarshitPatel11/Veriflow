const cron = require('node-cron');
const Workflow = require('../modules/workflow/workflow.model');
const { notifyRole } = require('../modules/notification/notification.service');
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
            
            for (const workflow of workflows) {
                // Find the first pending step
                const pendingStep = workflow.approvalSteps.find(step => step.status === 'PENDING');
                if (pendingStep) {
                    await notifyRole(
                        workflow.orgId, 
                        pendingStep.role, 
                        `Reminder: You have a pending approval request: ${workflow.title}`, 
                        `/workflows/${workflow._id}`, 
                        'ACTION_REQUIRED', 
                        workflow, 
                        pendingStep.level
                    ).catch(err => logger.error(`Error notifying role in cron: ${err.message}`));
                }
            }
            logger.info('Daily pending approvals reminder job completed.');
        } catch (error) {
            logger.error(`Cron job failed: ${error.message}`);
        }
    });
};

module.exports = { initCronJobs };
