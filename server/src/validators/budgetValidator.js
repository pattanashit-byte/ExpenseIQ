const { z } = require('zod');
const { EXPENSE_CATEGORIES } = require('../utils/constants');

const createBudgetSchema = z.object({
  category: z.string().trim().min(2, 'Category is required').max(40),
  monthlyLimit: z.coerce
    .number()
    .min(1, 'Monthly limit must be at least 1'),
  month: z.coerce
    .number()
    .int('Month must be a whole number')
    .min(1, 'Month must be between 1 and 12')
    .max(12, 'Month must be between 1 and 12'),
  year: z.coerce
    .number()
    .int('Year must be a whole number')
    .min(2000, 'Year must be 2000 or later')
    .max(2100, 'Year must be 2100 or earlier'),
});

const updateBudgetSchema = z.object({
  monthlyLimit: z.coerce
    .number()
    .min(1, 'Monthly limit must be at least 1'),
});

module.exports = {
  createBudgetSchema,
  updateBudgetSchema,
};
