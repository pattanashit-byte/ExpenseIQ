const { z } = require('zod');

const E164_REGEX = /^\+[1-9]\d{7,14}$/;
const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,100}$/;

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name cannot exceed 80 characters'),
  bio: z
    .string()
    .trim()
    .max(240, 'Bio cannot exceed 240 characters')
    .optional()
    .default(''),
  preferredLoginMethod: z.enum(['email', 'otp']).optional(),
});

const changeEmailSchema = z.object({
  newEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
});

const verifyEmailSchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be a 6-digit number'),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .regex(
        STRONG_PASSWORD_REGEX,
        'New password must be at least 8 characters and include uppercase, lowercase, number, and special character'
      ),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'New password and confirmation do not match',
  });

const changeMobileSchema = z.object({
  mobileNumber: z
    .string()
    .trim()
    .regex(
      E164_REGEX,
      'Mobile number must include country code in E.164 format (e.g. +919876543210)'
    ),
});

const verifyMobileSchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});

const sendLoginOtpSchema = z.object({
  mobileNumber: z
    .string()
    .trim()
    .regex(
      E164_REGEX,
      'Mobile number must include country code (e.g. +919876543210)'
    ),
});

const verifyLoginOtpSchema = z.object({
  mobileNumber: z
    .string()
    .trim()
    .regex(
      E164_REGEX,
      'Mobile number must include country code (e.g. +919876543210)'
    ),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});

module.exports = {
  updateProfileSchema,
  changeEmailSchema,
  verifyEmailSchema,
  changePasswordSchema,
  changeMobileSchema,
  verifyMobileSchema,
  sendLoginOtpSchema,
  verifyLoginOtpSchema,
};
