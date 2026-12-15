const User = require('../models/User');
const { generateToken } = require('../utils/jwt');
const { createAndSendOtp, verifyOtpRecord } = require('../services/otpService');
const { sendSuccess, sendError } = require('../utils/apiResponse');

const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select(
      '+pendingEmail +pendingMobileNumber'
    );

    return sendSuccess(res, 200, 'Profile retrieved successfully', {
      user: user.toJSON(),
      pendingEmail: user.pendingEmail || null,
      pendingMobileNumber: user.pendingMobileNumber || null,
    });
  } catch (error) {
    return next(error);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const { name, bio, preferredLoginMethod } = req.body;
    const user = await User.findById(req.user._id);

    if (preferredLoginMethod === 'otp' && !user.mobileVerified) {
      return sendError(
        res,
        400,
        'Please verify a mobile number before setting Mobile OTP as your preferred login method'
      );
    }

    user.name = name;
    user.bio = bio ?? user.bio;
    if (preferredLoginMethod) {
      user.preferredLoginMethod = preferredLoginMethod;
    }

    await user.save();

    return sendSuccess(res, 200, 'Profile updated successfully', {
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

const requestEmailChange = async (req, res, next) => {
  try {
    const { newEmail } = req.body;

    if (newEmail === req.user.email) {
      return sendError(
        res,
        400,
        'New email must be different from your current email'
      );
    }

    const existing = await User.findOne({
      email: newEmail,
      _id: { $ne: req.user._id },
    });
    if (existing) {
      return sendError(
        res,
        409,
        'This email address is already registered to another account'
      );
    }

    const user = await User.findById(req.user._id).select('+pendingEmail');
    user.pendingEmail = newEmail;
    await user.save();

    const otpMeta = await createAndSendOtp({
      userId: user._id,
      target: newEmail,
      purpose: 'verify_email',
      channel: 'email',
    });

    return sendSuccess(
      res,
      200,
      'Verification code sent to your new email address',
      {
        pendingEmail: newEmail,
        expiresInSeconds: otpMeta.expiresInSeconds,
        cooldownSeconds: otpMeta.cooldownSeconds,
      }
    );
  } catch (error) {
    return next(error);
  }
};

const verifyEmailChange = async (req, res, next) => {
  try {
    const { otp } = req.body;
    const user = await User.findById(req.user._id).select('+pendingEmail');

    if (!user.pendingEmail) {
      return sendError(res, 400, 'No pending email change request found');
    }

    const conflict = await User.findOne({
      email: user.pendingEmail,
      _id: { $ne: user._id },
    });
    if (conflict) {
      return sendError(
        res,
        409,
        'This email address is already registered to another account'
      );
    }

    await verifyOtpRecord({
      target: user.pendingEmail,
      purpose: 'verify_email',
      otp,
      userId: user._id,
    });

    user.email = user.pendingEmail;
    user.emailVerified = true;
    user.pendingEmail = null;
    await user.save();

    return sendSuccess(res, 200, 'Email address verified and updated', {
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    const isCurrentValid = await user.comparePassword(currentPassword);
    if (!isCurrentValid) {
      return sendError(res, 401, 'Current password is incorrect');
    }

    const isSamePassword = await user.comparePassword(newPassword);
    if (isSamePassword) {
      return sendError(
        res,
        400,
        'New password must be different from your current password'
      );
    }

    user.password = newPassword;
    await user.save();

    // Issue a fresh JWT for this session while older tokens are invalidated via passwordChangedAt
    const token = generateToken(user._id);

    return sendSuccess(
      res,
      200,
      'Password changed successfully. Previous sessions have been invalidated.',
      {
        user: user.toJSON(),
        token,
      }
    );
  } catch (error) {
    return next(error);
  }
};

const requestMobileChange = async (req, res, next) => {
  try {
    const { mobileNumber } = req.body;

    if (mobileNumber === req.user.mobileNumber && req.user.mobileVerified) {
      return sendError(
        res,
        400,
        'This mobile number is already verified on your account'
      );
    }

    const existingVerified = await User.findOne({
      mobileNumber,
      mobileVerified: true,
      _id: { $ne: req.user._id },
    });
    if (existingVerified) {
      return sendError(
        res,
        409,
        'This mobile number is already registered to another account'
      );
    }

    const user = await User.findById(req.user._id).select('+pendingMobileNumber');
    user.pendingMobileNumber = mobileNumber;
    await user.save();

    const otpMeta = await createAndSendOtp({
      userId: user._id,
      target: mobileNumber,
      purpose: 'verify_mobile',
      channel: 'sms',
    });

    return sendSuccess(
      res,
      200,
      'Verification OTP sent to your mobile number',
      {
        pendingMobileNumber: mobileNumber,
        expiresInSeconds: otpMeta.expiresInSeconds,
        cooldownSeconds: otpMeta.cooldownSeconds,
      }
    );
  } catch (error) {
    return next(error);
  }
};

const verifyMobileChange = async (req, res, next) => {
  try {
    const { otp } = req.body;
    const user = await User.findById(req.user._id).select('+pendingMobileNumber');

    if (!user.pendingMobileNumber) {
      return sendError(res, 400, 'No pending mobile number change request found');
    }

    const conflict = await User.findOne({
      mobileNumber: user.pendingMobileNumber,
      mobileVerified: true,
      _id: { $ne: user._id },
    });
    if (conflict) {
      return sendError(
        res,
        409,
        'This mobile number is already registered to another account'
      );
    }

    await verifyOtpRecord({
      target: user.pendingMobileNumber,
      purpose: 'verify_mobile',
      otp,
      userId: user._id,
    });

    user.mobileNumber = user.pendingMobileNumber;
    user.mobileVerified = true;
    user.pendingMobileNumber = null;
    await user.save();

    return sendSuccess(res, 200, 'Mobile number verified and updated', {
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  requestEmailChange,
  verifyEmailChange,
  changePassword,
  requestMobileChange,
  verifyMobileChange,
};
