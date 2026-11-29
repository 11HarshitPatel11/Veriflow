const getApprovalRequestTemplate = (user, workflow, approveUrl, rejectUrl, appUrl) => `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eaeaea; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
    <div style="background-color: #4f46e5; padding: 20px; text-align: center;">
        <h2 style="color: white; margin: 0; font-size: 24px;">Action Required: ${workflow.title}</h2>
    </div>
    <div style="padding: 30px;">
        <p style="font-size: 16px; color: #333;">Hello ${user.name},</p>
        <p style="font-size: 16px; color: #333;">You have a pending approval request for the workflow <strong>${workflow.title}</strong>.</p>
        <div style="background-color: #f9fafb; padding: 20px; border-radius: 6px; margin: 25px 0; border: 1px solid #e5e7eb;">
            <p style="margin: 0; font-size: 15px; color: #4b5563;"><strong>Description:</strong> ${workflow.description}</p>
        </div>
        <div style="text-align: center; margin-top: 30px; font-size: 16px;">
            <a href="${approveUrl}" style="display: inline-block; background-color: #16a34a; color: white; text-decoration: none; padding: 14px 28px; border-radius: 6px; font-weight: bold; margin-right: 15px;">Approve Action</a>
            <a href="${rejectUrl}" style="display: inline-block; background-color: #dc2626; color: white; text-decoration: none; padding: 14px 28px; border-radius: 6px; font-weight: bold;">Reject Action</a>
        </div>
        <p style="margin-top: 35px; font-size: 13px; color: #6b7280; text-align: center; border-top: 1px solid #eaeaea; padding-top: 20px;">
            For more details, please view the request in the <a href="${appUrl}/workflows/${workflow._id}" style="color: #4f46e5; text-decoration: underline;">Veriflow Dashboard</a>.
        </p>
    </div>
</div>
`;

const getApprovalConfirmedTemplate = (user, workflow, appUrl, action) => `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eaeaea; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
    <div style="background-color: ${action === 'APPROVE' ? '#16a34a' : '#dc2626'}; padding: 20px; text-align: center;">
        <h2 style="color: white; margin: 0; font-size: 24px;">Workflow ${action === 'APPROVE' ? 'Approved' : 'Rejected'}</h2>
    </div>
    <div style="padding: 30px;">
        <p style="font-size: 16px; color: #333;">Hello ${user.name},</p>
        <p style="font-size: 16px; color: #333;">The workflow <strong>${workflow.title}</strong> has been ${action === 'APPROVE' ? 'approved' : 'rejected'}.</p>
        <div style="text-align: center; margin-top: 30px;">
            <a href="${appUrl}/workflows/${workflow._id}" style="display: inline-block; background-color: #4f46e5; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">View in Dashboard</a>
        </div>
    </div>
</div>
`;

const getReminderTemplate = (user, workflow, appUrl) => `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #fhm; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
    <div style="background-color: #f59e0b; padding: 20px; text-align: center;">
        <h2 style="color: white; margin: 0; font-size: 24px;">Reminder: Action Required</h2>
    </div>
    <div style="padding: 30px;">
        <p style="font-size: 16px; color: #333;">Hello ${user.name},</p>
        <p style="font-size: 16px; color: #333;">This is a friendly reminder that you have a pending approval request for <strong>${workflow.title}</strong>.</p>
        <div style="text-align: center; margin-top: 30px;">
            <a href="${appUrl}/workflows/${workflow._id}" style="display: inline-block; background-color: #4f46e5; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Review Now</a>
        </div>
    </div>
</div>
`;

const getPasswordResetTemplate = (user, resetUrl) => `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eaeaea; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
    <div style="background-color: #4f46e5; padding: 20px; text-align: center;">
        <h2 style="color: white; margin: 0; font-size: 24px;">Password Reset Request</h2>
    </div>
    <div style="padding: 30px;">
        <p style="font-size: 16px; color: #333;">Hello ${user.name},</p>
        <p style="font-size: 16px; color: #333;">We received a request to reset your password. Click the button below to choose a new password.</p>
        <div style="text-align: center; margin-top: 30px;">
            <a href="${resetUrl}" style="display: inline-block; background-color: #4f46e5; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Reset Password</a>
        </div>
        <p style="margin-top: 30px; font-size: 13px; color: #6b7280; text-align: center;">If you did not request this, please ignore this email.</p>
    </div>
</div>
`;

const getInvitationTemplate = (email, orgName, inviteUrl) => `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eaeaea; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
    <div style="background-color: #4f46e5; padding: 20px; text-align: center;">
        <h2 style="color: white; margin: 0; font-size: 24px;">You're Invited!</h2>
    </div>
    <div style="padding: 30px;">
        <p style="font-size: 16px; color: #333;">Hello,</p>
        <p style="font-size: 16px; color: #333;">You've been invited to join <strong>${orgName}</strong> on Veriflow.</p>
        <div style="text-align: center; margin-top: 30px;">
            <a href="${inviteUrl}" style="display: inline-block; background-color: #4f46e5; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Join Organization</a>
        </div>
    </div>
</div>
`;

const getRealInvitationTemplate = (orgName, adminName, role, inviteUrl) => `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eaeaea; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
    <div style="background-color: #4f46e5; padding: 20px; text-align: center;">
        <h2 style="color: white; margin: 0; font-size: 24px;">You are invited to join ${orgName}</h2>
    </div>
    <div style="padding: 30px;">
        <p style="font-size: 16px; color: #333;">Hello,</p>
        <p style="font-size: 16px; color: #333;"><strong>${adminName}</strong> invited you to join <strong>${orgName}</strong> as <strong>${role}</strong>.</p>
        <div style="text-align: center; margin-top: 30px;">
            <a href="${inviteUrl}" style="display: inline-block; background-color: #4f46e5; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Accept Invitation</a>
        </div>
        <p style="margin-top: 30px; font-size: 14px; color: #555;">This link expires in 7 days.</p>
        <p style="margin-top: 15px; font-size: 14px; color: #555;">If you did not expect this invite, ignore this email.</p>
        <div style="margin-top: 30px; border-top: 1px solid #eaeaea; padding-top: 15px; text-align: center;">
            <p style="font-size: 12px; color: #999;">Sent by Veriflow</p>
        </div>
    </div>
</div>
`;

module.exports = {
    getApprovalRequestTemplate,
    getApprovalConfirmedTemplate,
    getReminderTemplate,
    getPasswordResetTemplate,
    getInvitationTemplate,
    getRealInvitationTemplate
};
