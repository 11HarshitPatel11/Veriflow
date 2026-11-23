const bcrypt = require('bcryptjs');
const User = require('./user.model');
const generateToken = require('../../utils/generateToken');
const Organization = require('../organization/organization.model');

// Precomputed hash to equalize timing against timing attacks on unknown email logins
const DUMMY_HASH = bcrypt.hashSync('orbit_timing_attack_mitigation_token', 10);

const register = async (req, res) => {
    const { name, email, password, orgName } = req.body;

    try {
        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({ message: 'User already exists' });
        }

        let org = null;
        if (orgName && orgName.trim()) {
            const cleanName = orgName.trim();
            const lower = cleanName.toLowerCase();
            const existingOrg = await Organization.findOne({ nameLower: lower });
            if (existingOrg) {
                return res.status(409).json({ message: 'Organization name taken' });
            }
            try {
                org = await Organization.create({
                    name: cleanName,
                    nameLower: lower
                });
            } catch (orgErr) {
                if (orgErr.code === 11000) {
                    return res.status(409).json({ message: 'Organization name taken' });
                }
                throw orgErr;
            }
        }

        const user = await User.create({
            name,
            email,
            password,
            organizations: org ? [{ orgId: org._id, role: 'ADMIN' }] : []
        });

        const populatedUser = await User.findById(user._id).populate('organizations.orgId');

        res.status(201).json({
            _id: populatedUser._id,
            name: populatedUser.name,
            email: populatedUser.email,
            organizations: populatedUser.organizations,
            token: generateToken(populatedUser._id)
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: 'Organization name taken' });
        }
        console.error('Registration Error:', error);
        res.status(500).json({ message: error.message });
    }
};

const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
            await bcrypt.compare(password || 'dummy', DUMMY_HASH);
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const user = await User.findOne({ email }).select('+password').populate('organizations.orgId');
        
        let isMatch = false;
        if (user) {
            isMatch = await user.comparePassword(password);
        } else {
            // Equalize timing for unknown users to prevent user enumeration
            await bcrypt.compare(password, DUMMY_HASH);
        }

        if (isMatch) {
            res.json({
                _id: user._id,
                name: user.name,
                email: user.email,
                organizations: user.organizations,
                token: generateToken(user._id)
            });
        } else {
            res.status(401).json({ message: 'Invalid email or password' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getMe = async (req, res) => {
    const user = await User.findById(req.user._id).populate('organizations.orgId');
    if (user) {
        res.json(user);
    } else {
        res.status(404).json({ message: 'User not found' });
    }
};

const logger = require('../../utils/logger');

const inviteUser = async (req, res) => {
    logger.warn('DEPRECATED: /api/auth/invite is deprecated. Use /api/invites instead.');
    const { name, email, password, role } = req.body;
    const orgId = req.orgId; // provided by restrictTo middleware

    try {
        let user = await User.findOne({ email });

        if (user) {
            // Check if already in org
            const inOrg = user.organizations.find(o => o.orgId.toString() === orgId.toString());
            if (inOrg) {
                return res.status(400).json({ message: 'User already in this organization' });
            }
            // Add to org
            user.organizations.push({ orgId, role });
            await user.save();
        } else {
            // Create user
            user = await User.create({
                name,
                email,
                password: password || 'Welcome123!', // default temp password
                organizations: [{ orgId, role }]
            });
        }

        const org = await Organization.findById(orgId);
        if (org) {
            // Generate a token or just send a direct login link depending on auth flow.
            // A password reset token pattern could also be used here so they can set a password.
            const resetToken = crypto.randomBytes(32).toString('hex');
            user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
            user.resetPasswordExpire = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days
            await user.save({ validateBeforeSave: false });
            
            await sendInvitationEmail(user.email, org.name, resetToken);
        }

        res.status(201).json({ message: 'User successfully added to organization' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateProfile = async (req, res) => {
    try {
        const { name, delegatedTo, delegationActive } = req.body;
        
        let updateData = {};
        if (name !== undefined) updateData.name = name;
        if (delegatedTo !== undefined) updateData.delegatedTo = delegatedTo;
        if (delegationActive !== undefined) updateData.delegationActive = delegationActive;

        const user = await User.findByIdAndUpdate(
            req.user._id,
            updateData,
            { new: true, runValidators: true }
        ).populate('organizations.orgId').populate('delegatedTo', 'name email');
        
        res.json(user);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const getOrgUsers = async (req, res) => {
    try {
        const orgId = req.orgId;
        const users = await User.find({ "organizations.orgId": orgId })
            .select('name email _id')
            .sort({ name: 1 });
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const crypto = require('crypto');
const { sendPasswordResetEmail, sendInvitationEmail } = require('../../services/email.service');

const forgotPassword = async (req, res) => {
    try {
        const user = await User.findOne({ email: req.body.email });
        if (!user) {
            return res.status(404).json({ message: 'There is no user with that email address.' });
        }

        const resetToken = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
        user.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // 10 minutes

        await user.save({ validateBeforeSave: false });

        try {
            await sendPasswordResetEmail(user.email, user, resetToken);
            res.status(200).json({ message: 'Token sent to email!' });
        } catch (err) {
            user.resetPasswordToken = undefined;
            user.resetPasswordExpire = undefined;
            await user.save({ validateBeforeSave: false });
            return res.status(500).json({ message: 'There was an error sending the email. Try again later!' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const resetPassword = async (req, res) => {
    try {
        const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpire: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ message: 'Token is invalid or has expired' });
        }

        user.password = req.body.password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save();

        res.status(200).json({
            message: 'Password reset successful',
            token: generateToken(user._id)
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = { register, login, getMe, inviteUser, updateProfile, getOrgUsers, forgotPassword, resetPassword };
