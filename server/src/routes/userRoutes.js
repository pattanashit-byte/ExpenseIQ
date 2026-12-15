const express = require('express');
const { rateLimit } = require('express-rate-limit');
const {
  getProfile,
  updateProfile,
  requestEmailChange,
  verifyEmailChange,
  changePassword,
  requestMobileChange,
  verifyMobileChange,
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  updateProfileSchema,
  changeEmailSchema,
  verifyEmailSchema,
  changePasswordSchema,
  changeMobileSchema,
  verifyMobileSchema,
} = require('../validators/userValidator');

const router = express.Router();

const sensitiveLimiter =
  process.env.NODE_ENV === 'test'
    ? (req, res, next) => next()
    : rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 20,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          success: false,
          message: 'Too many verification attempts. Please try again later.',
        },
      });

router.use(protect);

router.get('/profile', getProfile);
router.put('/profile', validate(updateProfileSchema), updateProfile);

router.post(
  '/change-email',
  sensitiveLimiter,
  validate(changeEmailSchema),
  requestEmailChange
);
router.post(
  '/verify-email',
  sensitiveLimiter,
  validate(verifyEmailSchema),
  verifyEmailChange
);

router.put(
  '/change-password',
  sensitiveLimiter,
  validate(changePasswordSchema),
  changePassword
);

router.post(
  '/change-mobile',
  sensitiveLimiter,
  validate(changeMobileSchema),
  requestMobileChange
);
router.post(
  '/verify-mobile',
  sensitiveLimiter,
  validate(verifyMobileSchema),
  verifyMobileChange
);

module.exports = router;
