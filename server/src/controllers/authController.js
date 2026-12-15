const User = require('../models/User');
const { generateToken } = require('../utils/jwt');
const {
  createAndSendOtp,
  verifyOtpRecord,
  OTP_TTL_MS,
  RESEND_COOLDOWN_MS,
} = require('../services/otpService');
const { sendSuccess, sendError } = require('../utils/apiResponse');

const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return sendError(res, 409, 'An account with this email already exists');
    }

    const user = await User.create({ name, email, password });
    const token = generateToken(user._id);

    return sendSuccess(res, 201, 'User registered successfully', {
      user,
      token,
    });
  } catch (error) {
    return next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return sendError(res, 401, 'Invalid email or password');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendError(res, 401, 'Invalid email or password');
    }

    const token = generateToken(user._id);

    return sendSuccess(res, 200, 'Login successful', {
      user: user.toJSON(),
      token,
    });
  } catch (error) {
    return next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Current user retrieved successfully', {
      user: req.user,
    });
  } catch (error) {
    return next(error);
  }
};

const sendLoginOtp = async (req, res, next) => {
  try {
    const { mobileNumber } = req.body;

    // Generic message prevents account enumeration
    const genericMessage =
      'If this mobile number is registered and verified, a 6-digit OTP has been sent.';

    const user = await User.findOne({
      mobileNumber,
      mobileVerified: true,
    });

    if (!user) {
      return sendSuccess(res, 200, genericMessage, {
        expiresInSeconds: OTP_TTL_MS / 1000,
        cooldownSeconds: RESEND_COOLDOWN_MS / 1000,
      });
    }

    const otpMeta = await createAndSendOtp({
      userId: user._id,
      target: mobileNumber,
      purpose: 'login_otp',
      channel: 'sms',
    });

    return sendSuccess(res, 200, genericMessage, {
      expiresInSeconds: otpMeta.expiresInSeconds,
      cooldownSeconds: otpMeta.cooldownSeconds,
    });
  } catch (error) {
    return next(error);
  }
};

const verifyLoginOtp = async (req, res, next) => {
  try {
    const { mobileNumber, otp } = req.body;

    const user = await User.findOne({
      mobileNumber,
      mobileVerified: true,
    });

    if (!user) {
      return sendError(res, 401, 'Invalid or expired OTP.');
    }

    await verifyOtpRecord({
      target: mobileNumber,
      purpose: 'login_otp',
      otp,
      userId: user._id,
    });

    const token = generateToken(user._id);

    return sendSuccess(res, 200, 'OTP login successful', {
      user: user.toJSON(),
      token,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  register,
  login,
  getMe,
  sendLoginOtp,
  verifyLoginOtp,
};
