const crypto = require('crypto');
const Invite = require('./invite.model');
const Organization = require('../organization/organization.model');
const User = require('../auth/user.model');
const emailService = require('../../services/email.service');
const AuditLog = require('../audit/audit.model');
const logger = require('../../utils/logger');

const generateToken = () => {
    return crypto.randomBytes(32).toString('hex');
};

const buildInviteUrl = (rawToken) => {
    const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:5173')
        .split(',')[0]
        .trim()
        .replace(/\/+$/, '');
    return `${baseUrl}/join?token=${rawToken}`;
};

const createInvite = async ({ orgId, email, role, department, invitedBy }) => {
    // Check if user is already a member
    const userExists = await User.findOne({ email });
    if (userExists) {
        const inOrg = userExists.organizations.find(o => o.orgId.toString() === orgId.toString());
        if (inOrg) {
            throw new Error('User is already a member of this organization');
        }
    }

    // Check if pending invite exists
    const existingInvite = await Invite.findOne({ orgId, email, status: 'pending' });
    if (existingInvite) {
        throw new Error('A pending invite already exists for this email');
    }

    const rawToken = generateToken();
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    const invite = await Invite.create({
        orgId,
        email,
        role,
        department,
        token: tokenHash,
        invitedBy,
        expiresAt
    });

    const org = await Organization.findById(orgId);
    const inviter = await User.findById(invitedBy);

    try {
        await emailService.sendOrganizationInviteEmail(email, {
            orgName: org.name,
            adminName: inviter.name,
            role,
            token: rawToken
        });
    } catch (emailErr) {
        logger.warn(`Failed to dispatch invite email: ${emailErr.message}`);
    }

    await AuditLog.create({
        orgId,
        actorId: invitedBy,
        action: 'INVITE_CREATED',
        entityType: 'USER',
        entityId: invite._id,
        details: { email, role }
    });

    const inviteObj = invite.toObject();
    inviteObj.rawToken = rawToken;
    inviteObj.inviteUrl = buildInviteUrl(rawToken);
    return inviteObj;
};

const acceptInvite = async ({ token, userId }) => {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const invite = await Invite.findOne({
        $or: [{ token: tokenHash }, { token }],
        status: 'pending'
    });
    if (!invite) {
        throw new Error('Invalid or expired invite token');
    }

    if (new Date() > invite.expiresAt) {
        invite.status = 'expired';
        await invite.save();
        throw new Error('Invite token has expired');
    }

    const user = await User.findById(userId);
    if (!user) {
        throw new Error('User not found');
    }

    if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
        throw new Error('This invite is associated with a different email address');
    }

    const inOrg = user.organizations.find(o => o.orgId.toString() === invite.orgId.toString());
    if (inOrg) {
        throw new Error('User is already a member of this organization');
    }

    user.organizations.push({ orgId: invite.orgId, role: invite.role });
    await user.save();

    invite.status = 'accepted';
    invite.acceptedAt = new Date();
    invite.usedByUserId = userId;
    await invite.save();

    await AuditLog.create({
        orgId: invite.orgId,
        actorId: userId,
        action: 'INVITE_ACCEPTED',
        entityType: 'USER',
        entityId: invite._id,
        details: { email: invite.email, role: invite.role }
    });

    return invite;
};

const revokeInvite = async ({ inviteId, adminId }) => {
    const invite = await Invite.findById(inviteId);
    if (!invite) {
        throw new Error('Invite not found');
    }
    
    if (invite.status !== 'pending') {
        throw new Error('Only pending invites can be revoked');
    }

    invite.status = 'revoked';
    await invite.save();

    await AuditLog.create({
        orgId: invite.orgId,
        actorId: adminId,
        action: 'INVITE_REVOKED',
        entityType: 'USER',
        entityId: invite._id,
        details: { email: invite.email }
    });

    return invite;
};

const resendInvite = async ({ inviteId, adminId }) => {
    const invite = await Invite.findById(inviteId);
    if (!invite || invite.status !== 'pending') {
        throw new Error('Only pending invites can be resent');
    }

    const rawToken = generateToken();
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    invite.token = tokenHash;
    invite.expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await invite.save();

    const org = await Organization.findById(invite.orgId);
    const inviter = await User.findById(adminId);

    try {
        await emailService.sendOrganizationInviteEmail(invite.email, {
            orgName: org.name,
            adminName: inviter.name,
            role: invite.role,
            token: rawToken
        });
    } catch (emailErr) {
        logger.warn(`Failed to resend invite email: ${emailErr.message}`);
    }

    await AuditLog.create({
        orgId: invite.orgId,
        actorId: adminId,
        action: 'INVITE_RESENT',
        entityType: 'USER',
        entityId: invite._id,
        details: { email: invite.email }
    });

    const inviteObj = invite.toObject();
    inviteObj.rawToken = rawToken;
    inviteObj.inviteUrl = buildInviteUrl(rawToken);
    return inviteObj;
};

module.exports = {
    createInvite,
    acceptInvite,
    revokeInvite,
    resendInvite
};
