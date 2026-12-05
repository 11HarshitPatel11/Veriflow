const Comment = require('./comment.model');
const Workflow = require('../workflow/workflow.model');
const User = require('../auth/user.model');
const { createAuditLog } = require('../audit/audit.service');

exports.createComment = async (req, res) => {
    try {
        const { message } = req.body;
        const workflowId = req.params.id; // From mergeParams or workflow router
        const orgId = req.orgId; // From restrictTo middleware
        const userId = req.user._id;

        if (!message || message.trim().length === 0) {
            return res.status(400).json({ message: 'Comment text is required' });
        }

        // Validate workflow exists and belongs to the org
        const workflow = await Workflow.findOne({ _id: workflowId, orgId });
        if (!workflow) {
            return res.status(404).json({ message: 'Workflow not found or access denied' });
        }

        const comment = await Comment.create({
            workflowId,
            orgId,
            authorId: userId,
            message: message.trim()
        });

        await comment.populate('authorId', 'name email');

        // Extract mentions (@username)
        const mentionRegex = /@(\w+)/g;
        let match;
        const mentions = [];
        while ((match = mentionRegex.exec(message)) !== null) {
            mentions.push(match[1]); // match[1] is the username/name
        }

        if (mentions.length > 0) {
            // Find users in DB by name or email who are in the organization
            const mentionedUsers = await User.find({
                name: { $in: mentions.map(m => new RegExp('^' + m + '$', 'i')) },
                'organizations.orgId': orgId
            });

            if (mentionedUsers.length > 0) {
                const { notifyUser } = require('../notification/notification.service');
                for (const u of mentionedUsers) {
                    if (u._id.toString() !== userId.toString()) {
                        await notifyUser(
                            u._id,
                            orgId,
                            `${comment.authorId.name} mentioned you in a workflow comment`,
                            `/workflows/${workflowId}`,
                            'INFO',
                            null,
                            null,
                            'normal',
                            `workflow:${workflowId}`,
                            'Workflow comments'
                        );
                    }
                }
                comment.mentions = mentionedUsers.map(u => u._id);
                await comment.save();
            }
        }
        
        await createAuditLog({
            orgId,
            actorId: userId,
            action: 'CREATE_COMMENT',
            entityType: 'WORKFLOW',
            entityId: workflowId,
            details: { commentId: comment._id, messageSnippet: message.substring(0, 50) },
            req
        });

        res.status(201).json(comment);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

exports.getComments = async (req, res) => {
    try {
        const workflowId = req.params.id;
        const orgId = req.orgId;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;

        const workflow = await Workflow.findOne({ _id: workflowId, orgId });
        if (!workflow) {
            return res.status(404).json({ message: 'Workflow not found or access denied' });
        }

        const comments = await Comment.find({ workflowId, orgId })
            .sort({ createdAt: 1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .populate('authorId', 'name email');

        res.status(200).json(comments);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

exports.editComment = async (req, res) => {
    try {
        const { message } = req.body;
        const commentId = req.params.commentId;
        const userId = req.user._id;

        if (!message || message.trim().length === 0) {
            return res.status(400).json({ message: 'Comment text is required' });
        }

        const comment = await Comment.findOne({ _id: commentId, orgId: req.orgId });
        if (!comment) {
            return res.status(404).json({ message: 'Comment not found' });
        }

        if (comment.isDeleted) {
            return res.status(400).json({ message: 'Cannot edit a deleted comment' });
        }

        if (comment.authorId.toString() !== userId.toString()) {
            return res.status(403).json({ message: 'You can only edit your own comments' });
        }

        const tenMinsInMs = 10 * 60 * 1000;
        if (new Date() - new Date(comment.createdAt) > tenMinsInMs) {
            return res.status(400).json({ message: 'Comment can only be edited within 10 minutes of creation' });
        }

        comment.message = message.trim();
        comment.isEdited = true;
        await comment.save();

        await createAuditLog({
            orgId: comment.orgId,
            actorId: userId,
            action: 'EDIT_COMMENT',
            entityType: 'WORKFLOW',
            entityId: comment.workflowId,
            details: { commentId: comment._id },
            req
        });

        await comment.populate('authorId', 'name email');

        res.status(200).json(comment);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

exports.deleteComment = async (req, res) => {
    try {
        const commentId = req.params.commentId;
        const userId = req.user._id;
        const userRole = req.userRole;

        const comment = await Comment.findOne({ _id: commentId, orgId: req.orgId });
        if (!comment) {
            return res.status(404).json({ message: 'Comment not found' });
        }

        if (comment.authorId.toString() !== userId.toString() && userRole !== 'ADMIN') {
            return res.status(403).json({ message: 'You do not have permission to delete this comment' });
        }

        comment.isDeleted = true;
        comment.message = '[Comment removed]';
        await comment.save();

        await createAuditLog({
            orgId: req.orgId,
            actorId: userId,
            action: 'DELETE_COMMENT',
            entityType: 'WORKFLOW',
            entityId: comment.workflowId,
            details: { commentId: comment._id },
            req
        });

        res.status(200).json({ message: 'Comment removed successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server Error' });
    }
};
