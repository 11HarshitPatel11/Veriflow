require('dotenv').config();
const { 
    sendApprovalRequestEmail,
    sendApprovalConfirmedEmail,
    sendReminderEmail,
    sendPasswordResetEmail,
    sendInvitationEmail,
    sendOrganizationInviteEmail
} = require('./src/services/email.service');

const toEmail = 'hariommodi7898@gmail.com'; // using corrected email domain from your message

const testUser = {
    _id: 'dummy-user-id-123',
    name: 'Test User',
    email: 'test@example.com'
};

const testWorkflow = {
    _id: 'dummy-workflow-id-456',
    title: 'Software Deployment Workflow'
};

async function runTests() {
    console.log(`Starting Email Tests for: ${toEmail}`);
    try {
        console.log('1. Testing sendApprovalRequestEmail...');
        await sendApprovalRequestEmail(toEmail, testUser, testWorkflow, 1);

        console.log('\n2. Testing sendApprovalConfirmedEmail...');
        await sendApprovalConfirmedEmail(toEmail, testUser, testWorkflow, 'APPROVE');

        console.log('\n3. Testing sendReminderEmail...');
        await sendReminderEmail(toEmail, testUser, testWorkflow);

        console.log('\n4. Testing sendPasswordResetEmail...');
        await sendPasswordResetEmail(toEmail, testUser, 'reset-token-789');

        console.log('\n5. Testing sendInvitationEmail...');
        await sendInvitationEmail(toEmail, 'Veriflow Enterprise', 'invite-token-abc');

        console.log('\n6. Testing sendOrganizationInviteEmail...');
        await sendOrganizationInviteEmail(toEmail, {
            orgName: 'Veriflow Enterprise',
            adminName: 'Harshit Patel',
            role: 'Admin',
            token: 'org-invite-token-xyz'
        });

        console.log('\n✅ All test emails executed successfully!');
    } catch (error) {
        console.error('\n❌ Error occurred during tests:', error.message);
    }
}

runTests();
