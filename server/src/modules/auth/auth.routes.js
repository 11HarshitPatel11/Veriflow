const express = require('express');
const { register, login, getMe, inviteUser, updateProfile, getOrgUsers, forgotPassword, resetPassword } = require('./auth.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
    registerSchema,
    loginSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    updateProfileSchema,
    inviteUserSchema,
    getUsersSchema
} = require('./auth.schemas');

const router = express.Router();

router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.post('/forgot-password', validate(forgotPasswordSchema), forgotPassword);
router.post('/reset-password/:token', validate(resetPasswordSchema), resetPassword);
router.get('/me', protect, getMe);
router.patch('/me', protect, validate(updateProfileSchema), updateProfile);
router.get('/users', protect, tenantGuard, validate(getUsersSchema), getOrgUsers);
router.post('/invite', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'HR'), validate(inviteUserSchema), inviteUser);

module.exports = router;
