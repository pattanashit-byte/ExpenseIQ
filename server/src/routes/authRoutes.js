const express = require('express');
const { rateLimit } = require('express-rate-limit');
const {
  register,
  login,
  getMe,
  sendLoginOtp,
  verifyLoginOtp,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { registerSchema, loginSchema } = require('../validators/authValidator');
const {
  sendLoginOtpSchema,
  verifyLoginOtpSchema,
} = require('../validators/userValidator');

const router = express.Router();

const authLimiter =
  process.env.NODE_ENV === 'test'
    ? (req, res, next) => next()
    : rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 30,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          success: false,
          message: 'Too many authentication attempts, please try again later.',
        },
      });

const otpLimiter =
  process.env.NODE_ENV === 'test'
    ? (req, res, next) => next()
    : rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 15,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          success: false,
          message: 'Too many OTP requests. Please try again later.',
        },
      });

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/send-otp', otpLimiter, validate(sendLoginOtpSchema), sendLoginOtp);
router.post('/verify-otp', otpLimiter, validate(verifyLoginOtpSchema), verifyLoginOtp);
router.get('/me', protect, getMe);

module.exports = router;
