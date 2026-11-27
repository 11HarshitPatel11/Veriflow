const inviteService = require('./invite.service');
const Invite = require('./invite.model');
const Organization = require('../organization/organization.model');

exports.inviteMember = async (req, res) => {
    try {
        const { email, role, department } = req.body;
        const orgId = req.orgId;
        
        // orgId is usually verified in middleware to check if user is admin
        const invite = await inviteService.createInvite({
            orgId,
            email,
            role,
            department,
            invitedBy: req.user._id
        });

        res.status(201).json({ success: true, data: invite });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

exports.acceptInvite = async (req, res) => {
    try {
        const { token } = req.body;
        const invite = await inviteService.acceptInvite({
            token,
            userId: req.user._id
        });

        res.status(200).json({ success: true, data: invite });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

exports.getOrganizationInvites = async (req, res) => {
    try {
        const orgId = req.orgId;
        const invites = await Invite.find({ orgId }).populate('invitedBy', 'name email').sort({ createdAt: -1 });
        res.status(200).json({ success: true, data: invites });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

exports.validateToken = async (req, res) => {
    try {
        const { token } = req.params;
        const crypto = require('crypto');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const invite = await Invite.findOne({
            $or: [{ token: tokenHash }, { token }],
            status: 'pending'
        }).populate('orgId', 'name');
        
        if (!invite) {
            return res.status(404).json({ success: false, message: 'Invalid or expired invite token' });
        }

        if (new Date() > invite.expiresAt) {
            return res.status(400).json({ success: false, message: 'Invite token has expired' });
        }

        res.status(200).json({ success: true, data: { orgName: invite.orgId.name, role: invite.role, email: invite.email } });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

exports.resendInvite = async (req, res) => {
    try {
        const { id } = req.params;
        const invite = await inviteService.resendInvite({
            inviteId: id,
            adminId: req.user._id
        });

        res.status(200).json({ success: true, data: invite });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

exports.revokeInvite = async (req, res) => {
    try {
        const { id } = req.params;
        const invite = await inviteService.revokeInvite({
            inviteId: id,
            adminId: req.user._id
        });

        res.status(200).json({ success: true, data: invite });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
