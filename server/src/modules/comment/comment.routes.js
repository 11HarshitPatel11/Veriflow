const express = require('express');
const { createComment, getComments, editComment, deleteComment } = require('./comment.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
    createCommentSchema,
    getCommentsSchema,
    editCommentSchema,
    deleteCommentSchema
} = require('./comment.schemas');

const router = express.Router({ mergeParams: true });

router.use(protect, tenantGuard);
router.use(restrictTo('ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'));

router.route('/')
    .get(validate(getCommentsSchema), getComments)
    .post(validate(createCommentSchema), createComment);

router.route('/:commentId')
    .put(validate(editCommentSchema), editComment)
    .delete(validate(deleteCommentSchema), deleteComment);

module.exports = router;
