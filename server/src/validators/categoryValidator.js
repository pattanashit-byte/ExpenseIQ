const { z } = require('zod');

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

const createCategorySchema = z.object({
  name: z
    .string({ required_error: 'Category name is required' })
    .trim()
    .min(2, 'Category name must be at least 2 characters')
    .max(40, 'Category name cannot exceed 40 characters'),
  type: z.enum(['income', 'expense'], {
    errorMap: () => ({ message: 'Category type must be income or expense' }),
  }),
  icon: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .optional()
    .default('Tag'),
  color: z
    .string()
    .trim()
    .regex(hexColorRegex, 'Color must be a valid hex code (e.g. #6366f1)')
    .optional()
    .default('#6366f1'),
});

const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Category name must be at least 2 characters')
      .max(40, 'Category name cannot exceed 40 characters')
      .optional(),
    icon: z.string().trim().min(1).max(40).optional(),
    color: z
      .string()
      .trim()
      .regex(hexColorRegex, 'Color must be a valid hex code (e.g. #6366f1)')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

module.exports = {
  createCategorySchema,
  updateCategorySchema,
};
