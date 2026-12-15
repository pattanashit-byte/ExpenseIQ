const { z } = require('zod');
const {
  TRANSACTION_TYPES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} = require('../utils/constants');

const transactionBaseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(120, 'Title cannot exceed 120 characters'),
  amount: z.coerce
    .number()
    .positive('Amount must be greater than 0'),
  type: z.enum(TRANSACTION_TYPES, 'Type must be either income or expense'),
  category: z.string().trim().min(1, 'Category is required'),
  date: z.coerce.date('Please provide a valid date'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters')
    .optional()
    .default(''),
});

const validateCategoryForType = (data, ctx) => {
  if (!data.type || !data.category) return;
  const validList =
    data.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  if (!validList.includes(data.category)) {
    ctx.addIssue({
      code: 'custom',
      path: ['category'],
      message: `Category "${data.category}" is not valid for ${data.type} transactions`,
    });
  }
};

const createTransactionSchema = transactionBaseSchema.superRefine(
  validateCategoryForType
);

const updateTransactionSchema = transactionBaseSchema
  .partial()
  .superRefine(validateCategoryForType);

module.exports = {
  createTransactionSchema,
  updateTransactionSchema,
};
