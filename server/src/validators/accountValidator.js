const { z } = require('zod');
const { ACCOUNT_GROUPS } = require('../models/Account');

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

const createAccountSchema = z.object({
  group: z.enum(ACCOUNT_GROUPS, {
    errorMap: () => ({ message: 'Please select a valid account group' }),
  }),
  name: z
    .string({ required_error: 'Account name is required' })
    .trim()
    .min(2, 'Account name must be at least 2 characters')
    .max(60, 'Account name cannot exceed 60 characters'),
  initialBalance: z.coerce
    .number({ invalid_type_error: 'Initial amount must be a valid number' })
    .finite('Initial amount must be a finite number')
    .default(0),
  description: z.string().trim().max(200).optional().default(''),
  icon: z.string().trim().min(1).max(40).optional().default('Wallet'),
  color: z
    .string()
    .trim()
    .regex(hexColorRegex, 'Color must be a valid hex code (e.g. #6366f1)')
    .optional()
    .default('#6366f1'),
});

const updateAccountSchema = z
  .object({
    group: z.enum(ACCOUNT_GROUPS).optional(),
    name: z.string().trim().min(2).max(60).optional(),
    description: z.string().trim().max(200).optional(),
    icon: z.string().trim().min(1).max(40).optional(),
    color: z.string().trim().regex(hexColorRegex).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

const transferSchema = z
  .object({
    fromAccountId: z.string({ required_error: 'Source account is required' }).trim().min(1),
    toAccountId: z.string({ required_error: 'Destination account is required' }).trim().min(1),
    amount: z.coerce
      .number({ required_error: 'Transfer amount is required' })
      .positive('Transfer amount must be greater than 0')
      .finite('Transfer amount must be a valid number'),
    date: z.string().optional(),
    notes: z.string().trim().max(300).optional().default(''),
  })
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: 'Source and destination accounts must be different',
    path: ['toAccountId'],
  });

module.exports = {
  createAccountSchema,
  updateAccountSchema,
  transferSchema,
};
