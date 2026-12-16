const path = require('path');
const Organization = require('./organization.model');
const User = require('../auth/user.model');
const AppError = require('../../utils/AppError');
const logger = require('../../utils/logger');
const { logSecurityEvent } = require('../audit/audit.service');

const createOrganization = async (req, res, next) => {
    try {
        const { name, slug, description } = req.body;
        const cleanName = name.trim();
        const nameLower = cleanName.toLowerCase();
        const generatedSlug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'workspace';
        const cleanSlug = (slug || generatedSlug).toLowerCase();

        // Check for collisions on either name or slug
        const existing = await Organization.findOne({
            $or: [
                { nameLower },
                { slug: cleanSlug }
            ]
        });

        if (existing) {
            return next(new AppError('Organization name or slug already taken', 409, 'CONFLICT'));
        }

        let org;
        try {
            org = await Organization.create({
                name: cleanName,
                nameLower,
                slug: cleanSlug,
                description
            });
        } catch (err) {
            if (err.code === 11000) {
                return next(new AppError('Organization name or slug already taken', 409, 'CONFLICT'));
            }
            throw err;
        }

        // Creator gets role ADMIN
        await User.findByIdAndUpdate(req.user._id, {
            $push: {
                organizations: {
                    orgId: org._id,
                    role: 'ADMIN'
                }
            }
        });

        await logSecurityEvent({
            action: 'ORG_CREATED',
            entityType: 'ORGANIZATION',
            orgId: org._id,
            actorId: req.user._id,
            entityId: org._id,
            details: { name: org.name, slug: org.slug },
            req
        });

        res.status(201).json({
            success: true,
            organization: org,
            role: 'ADMIN'
        });
    } catch (error) {
        next(error);
    }
};

const getMyOrganizations = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).populate('organizations.orgId');
        if (!user) {
            return next(new AppError('User not found', 404, 'NOT_FOUND'));
        }

        const orgs = (user.organizations || [])
            .filter(o => o.orgId)
            .map(o => ({
                orgId: o.orgId._id,
                _id: o.orgId._id,
                name: o.orgId.name,
                slug: o.orgId.slug || o.orgId.nameLower,
                description: o.orgId.description,
                role: o.role
            }));

        res.status(200).json({
            success: true,
            organizations: orgs
        });
    } catch (error) {
        next(error);
    }
};

const removeUserFromOrgCleanup = async ({ userId, orgId }) => {
    await User.findByIdAndUpdate(userId, {
        $pull: { organizations: { orgId } }
    });

    // Unassign any open non-archived TaskFlow tasks held by the departing/removed member in this org
    try {
        const { Task } = require(path.join(__dirname, '../../../dist/modules/task/task.model'));
        await Task.updateMany(
            {
                orgId,
                assigneeId: userId,
                archivedAt: null,
                status: { $nin: ['done', 'canceled'] }
            },
            { $set: { assigneeId: null } }
        );
    } catch (taskErr) {
        logger.warn(`Failed to unassign tasks on org removal: ${taskErr.message}`);
    }

    // Evict any active socket connections for this user from the org and project rooms
    try {
        const { getIo, evictUserFromOrg } = require('../../socket');
        if (typeof evictUserFromOrg === 'function') {
            await evictUserFromOrg(userId.toString(), orgId.toString());
        }
        const io = getIo();
        if (io) {
            const userRoom = io.sockets.adapter?.rooms?.get(`user_${userId.toString()}`);
            if (userRoom) {
                for (const socketId of userRoom) {
                    const s = io.sockets.sockets.get(socketId);
                    if (s) {
                        s.leave(`org_${orgId}`);
                        if (Array.isArray(s.user?.organizations)) {
                            s.user.organizations = s.user.organizations.filter(o => {
                                const id = o.orgId?._id ? o.orgId._id.toString() : o.orgId?.toString();
                                return id !== orgId.toString();
                            });
                        }
                    }
                }
            }
        }
    } catch (socketErr) {
        // Socket may not be initialized in all environments/tests
    }
};

const leaveOrganization = async (req, res, next) => {
    try {
        const { orgId } = req.params;
        const user = await User.findById(req.user._id);

        if (!user) {
            return next(new AppError('User not found', 404, 'NOT_FOUND'));
        }

        const membership = user.organizations.find(o => o.orgId.toString() === orgId.toString());
        if (!membership) {
            return next(new AppError('You are not a member of this organization', 404, 'NOT_FOUND'));
        }

        // Last Admin Guard: Cannot leave if you are the only ADMIN
        if (membership.role === 'ADMIN') {
            const otherAdmins = await User.countDocuments({
                _id: { $ne: user._id },
                organizations: {
                    $elemMatch: {
                        orgId,
                        role: 'ADMIN'
                    }
                }
            });

            if (otherAdmins === 0) {
                return next(new AppError('Cannot leave organization as the only administrator. Please transfer admin ownership or delete the organization.', 400, 'CANNOT_LEAVE_AS_LAST_ADMIN'));
            }
        }

        await removeUserFromOrgCleanup({ userId: user._id, orgId });

        await logSecurityEvent({
            action: 'MEMBER_LEFT',
            entityType: 'ORGANIZATION',
            orgId,
            actorId: user._id,
            entityId: orgId,
            details: { role: membership.role },
            req
        });

        res.status(200).json({
            success: true,
            message: 'Successfully left organization'
        });
    } catch (error) {
        next(error);
    }
};

const listOrgMembers = async (req, res, next) => {
    try {
        const orgId = req.orgId;
        const users = await User.find({ 'organizations.orgId': orgId })
            .select('name email organizations')
            .sort({ name: 1 })
            .lean();

        const members = users.map((u) => {
            const membership = (u.organizations || []).find(
                (o) => o.orgId && o.orgId.toString() === orgId.toString()
            );
            return {
                _id: u._id,
                name: u.name,
                email: u.email,
                role: membership ? membership.role : 'EMPLOYEE'
            };
        });

        res.status(200).json({
            success: true,
            data: members
        });
    } catch (error) {
        next(error);
    }
};

const removeMember = async (req, res, next) => {
    try {
        const { orgId, userId } = req.params;

        if (req.user._id.toString() === userId.toString()) {
            return next(new AppError('You cannot remove yourself from the organization', 400, 'CANNOT_REMOVE_SELF'));
        }

        const targetUser = await User.findById(userId);
        if (!targetUser) {
            return next(new AppError('Member not found in this organization', 404, 'NOT_FOUND'));
        }

        const membership = (targetUser.organizations || []).find(
            (o) => o.orgId && o.orgId.toString() === orgId.toString()
        );
        if (!membership) {
            return next(new AppError('Member not found in this organization', 404, 'NOT_FOUND'));
        }

        if (membership.role === 'ADMIN') {
            const otherAdmins = await User.countDocuments({
                _id: { $ne: targetUser._id },
                organizations: {
                    $elemMatch: {
                        orgId,
                        role: 'ADMIN'
                    }
                }
            });

            if (otherAdmins === 0) {
                return next(new AppError('Cannot remove the last administrator of the organization', 400, 'CANNOT_REMOVE_LAST_ADMIN'));
            }
        }

        await removeUserFromOrgCleanup({ userId: targetUser._id, orgId });

        await logSecurityEvent({
            action: 'MEMBER_REMOVED',
            entityType: 'USER',
            orgId,
            actorId: req.user._id,
            entityId: targetUser._id,
            details: {
                targetUserId: targetUser._id.toString(),
                email: targetUser.email,
                role: membership.role
            },
            req
        });

        res.status(200).json({
            success: true,
            message: 'Member removed from organization'
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createOrganization,
    getMyOrganizations,
    leaveOrganization,
    listOrgMembers,
    removeMember
};
