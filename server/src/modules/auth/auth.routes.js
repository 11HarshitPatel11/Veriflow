const express = require('express');
const {
    register,
    login,
    getMe,
    updateProfile,
    getOrgUsers,
    forgotPassword,
    resetPassword,
    refresh,
    logout,
    logoutAll,
    getSessions,
    revokeSession,
    verifyEmail,
    resendVerification,
    changePassword
} = require('./auth.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
    registerSchema,
    loginSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    updateProfileSchema,
    getUsersSchema,
    verifyEmailSchema,
    resendVerificationSchema,
    changePasswordSchema
} = require('./auth.schemas');

const router = express.Router();

router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.post('/verify-email', validate(verifyEmailSchema), verifyEmail);
router.post('/resend-verification', validate(resendVerificationSchema), resendVerification);
router.post('/change-password', protect, validate(changePasswordSchema), changePassword);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.post('/logout-all', protect, logoutAll);
router.get('/sessions', protect, getSessions);
router.delete('/sessions/:id', protect, revokeSession);
router.post('/forgot-password', validate(forgotPasswordSchema), forgotPassword);
router.post('/reset-password/:token', validate(resetPasswordSchema), resetPassword);
router.get('/me', protect, getMe);
router.patch('/me', protect, validate(updateProfileSchema), updateProfile);
router.get('/users', protect, tenantGuard, validate(getUsersSchema), getOrgUsers);

module.exports = router;
