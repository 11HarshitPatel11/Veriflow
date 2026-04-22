const express = require('express');
const { register, login, getMe, inviteUser, updateProfile, getOrgUsers, forgotPassword, resetPassword } = require('./auth.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password/:token', resetPassword);
router.get('/me', protect, getMe);
router.patch('/me', protect, updateProfile);
router.get('/users', protect, getOrgUsers);
router.post('/invite', protect, restrictTo('ADMIN', 'MANAGER', 'HR'), inviteUser);

module.exports = router;
