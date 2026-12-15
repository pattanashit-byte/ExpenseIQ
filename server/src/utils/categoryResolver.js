const Category = require('../models/Category');
const constants = require('./constants');

const EXPENSE_DEFAULTS = constants.EXPENSE_CATEGORIES || [
  'Food',
  'Transportation',
  'Housing',
  'Utilities',
  'Entertainment',
  'Healthcare',
  'Shopping',
  'Education',
  'Travel',
  'Other',
];

const INCOME_DEFAULTS = constants.INCOME_CATEGORIES || [
  'Salary',
  'Freelance',
  'Business',
  'Investments',
  'Gifts',
  'Other Income',
];

const DEFAULT_META = {
  // Expense defaults
  Food: { icon: 'Utensils', color: '#f97316' },
  Transportation: { icon: 'Car', color: '#3b82f6' },
  Housing: { icon: 'Home', color: '#8b5cf6' },
  Utilities: { icon: 'Zap', color: '#eab308' },
  Entertainment: { icon: 'Film', color: '#ec4899' },
  Healthcare: { icon: 'HeartPulse', color: '#ef4444' },
  Shopping: { icon: 'ShoppingBag', color: '#14b8a6' },
  Education: { icon: 'GraduationCap', color: '#6366f1' },
  Travel: { icon: 'Plane', color: '#06b6d4' },
  Other: { icon: 'MoreHorizontal', color: '#64748b' },
  // Income defaults
  Salary: { icon: 'Briefcase', color: '#10b981' },
  Freelance: { icon: 'Laptop', color: '#22c55e' },
  Business: { icon: 'Building2', color: '#0ea5e9' },
  Investments: { icon: 'TrendingUp', color: '#6366f1' },
  Gifts: { icon: 'Gift', color: '#f43f5e' },
  'Other Income': { icon: 'Coins', color: '#84cc16' },
};

function getDefaultCategories(type) {
  const build = (list, catType) =>
    list.map((name) => ({
      id: `default:${catType}:${name.toLowerCase()}`,
      name,
      type: catType,
      icon: DEFAULT_META[name]?.icon || 'Tag',
      color: DEFAULT_META[name]?.color || (catType === 'income' ? '#10b981' : '#6366f1'),
      isCustom: false,
    }));

  if (type === 'expense') return build(EXPENSE_DEFAULTS, 'expense');
  if (type === 'income') return build(INCOME_DEFAULTS, 'income');
  return [
    ...build(EXPENSE_DEFAULTS, 'expense'),
    ...build(INCOME_DEFAULTS, 'income'),
  ];
}

function findDefaultCategoryName(type, categoryName) {
  const target = String(categoryName || '').trim().toLowerCase();
  const list = type === 'income' ? INCOME_DEFAULTS : EXPENSE_DEFAULTS;
  return list.find((item) => item.toLowerCase() === target) || null;
}

async function isValidCategoryForUser(userId, type, categoryName) {
  const trimmed = String(categoryName || '').trim();
  if (!trimmed || !['income', 'expense'].includes(type)) {
    return { valid: false, resolvedName: null };
  }

  const defaultMatch = findDefaultCategoryName(type, trimmed);
  if (defaultMatch) {
    return { valid: true, resolvedName: defaultMatch, isCustom: false };
  }

  const customMatch = await Category.findOne({
    userId,
    type,
    normalizedName: trimmed.toLowerCase(),
  }).lean();

  if (customMatch) {
    return { valid: true, resolvedName: customMatch.name, isCustom: true };
  }

  return { valid: false, resolvedName: null };
}

module.exports = {
  EXPENSE_DEFAULTS,
  INCOME_DEFAULTS,
  DEFAULT_META,
  getDefaultCategories,
  findDefaultCategoryName,
  isValidCategoryForUser,
};
