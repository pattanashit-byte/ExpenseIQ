const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const OtpVerification = require('../models/OtpVerification');
const smsService = require('./smsService');

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 45 * 1000; // 45 seconds
const MAX_ATTEMPTS = 5;

const generateNumericOtp = () => String(crypto.randomInt(100000, 1000000));

const createAndSendOtp = async ({
  userId,
  target,
  purpose,
  channel = 'sms',
  skipCooldown = false,
}) => {
  const normalizedTarget = target.trim();

  if (!skipCooldown) {
    const recent = await OtpVerification.findOne({
      target: normalizedTarget,
      purpose,
    }).sort({ createdAt: -1 });

    if (recent) {
      const elapsedMs = Date.now() - recent.createdAt.getTime();
      if (elapsedMs < RESEND_COOLDOWN_MS) {
        const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
        const err = new Error(
          `Please wait ${waitSeconds} seconds before requesting a new OTP.`
        );
        err.statusCode = 429;
        throw err;
      }
    }
  }

  await OtpVerification.updateMany(
    { target: normalizedTarget, purpose, used: false },
    { $set: { used: true } }
  );

  const otp = generateNumericOtp();
  const otpHash = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await OtpVerification.create({
    userId,
    target: normalizedTarget,
    purpose,
    otpHash,
    expiresAt,
    attempts: 0,
    maxAttempts: MAX_ATTEMPTS,
    used: false,
  });

  const delivery = await smsService.sendOtpNotification({
    channel,
    target: normalizedTarget,
    otp,
    purpose,
  });

  return {
    expiresInSeconds: OTP_TTL_MS / 1000,
    cooldownSeconds: RESEND_COOLDOWN_MS / 1000,
    provider: delivery.provider,
  };
};

const verifyOtpRecord = async ({ target, purpose, otp, userId = null }) => {
  const query = {
    target: target.trim(),
    purpose,
    used: false,
  };
  if (userId) {
    query.userId = userId;
  }

  const record = await OtpVerification.findOne(query)
    .select('+otpHash')
    .sort({ createdAt: -1 });

  if (!record) {
    const err = new Error('Invalid or expired OTP.');
    err.statusCode = 400;
    throw err;
  }

  if (record.expiresAt.getTime() < Date.now()) {
    record.used = true;
    await record.save();
    const err = new Error('OTP has expired. Please request a new one.');
    err.statusCode = 400;
    throw err;
  }

  if (record.attempts >= record.maxAttempts) {
    record.used = true;
    await record.save();
    const err = new Error(
      'Maximum verification attempts exceeded. Please request a new OTP.'
    );
    err.statusCode = 429;
    throw err;
  }

  const isMatch = await bcrypt.compare(String(otp).trim(), record.otpHash);
  if (!isMatch) {
    record.attempts += 1;
    const remaining = Math.max(0, record.maxAttempts - record.attempts);
    if (remaining === 0) {
      record.used = true;
    }
    await record.save();

    const err = new Error(
      remaining > 0
        ? `Invalid OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
        : 'Maximum verification attempts exceeded. Please request a new OTP.'
    );
    err.statusCode = remaining > 0 ? 400 : 429;
    throw err;
  }

  record.used = true;
  await record.save();

  return record;
};

module.exports = {
  createAndSendOtp,
  verifyOtpRecord,
  OTP_TTL_MS,
  RESEND_COOLDOWN_MS,
  MAX_ATTEMPTS,
};
