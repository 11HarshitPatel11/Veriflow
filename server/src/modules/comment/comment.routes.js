const express = require('express');
const { createComment, getComments, editComment, deleteComment } = require('./comment.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');

// mergeParams: true allows access to :id from parent router
const router = express.Router({ mergeParams: true });

router.use(protect);
router.use(restrictTo('ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'));

router.route('/')
    .get(getComments)
    .post(createComment);

router.route('/:commentId')
    .put(editComment)
    .delete(deleteComment);

module.exports = router;
