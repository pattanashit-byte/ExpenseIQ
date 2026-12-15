const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { sendSuccess } = require('../utils/apiResponse');

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const round2 = (num) => Number((num || 0).toFixed(2));

const resolvePeriod = (query) => {
  const now = new Date();
  const period = query.period === 'yearly' ? 'yearly' : 'monthly';
  const parsedYear = parseInt(query.year, 10);
  const parsedMonth = parseInt(query.month, 10);

  const year =
    parsedYear >= 2000 && parsedYear <= 2100
      ? parsedYear
      : now.getUTCFullYear();
  const month =
    parsedMonth >= 1 && parsedMonth <= 12
      ? parsedMonth
      : now.getUTCMonth() + 1;

  const startDate =
    period === 'yearly'
      ? new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0))
      : new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));

  const endDate =
    period === 'yearly'
      ? new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999))
      : new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

  return { period, year, month, startDate, endDate };
};

const getAnalyticsOverview = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { period, year, month, startDate, endDate } = resolvePeriod(req.query);

    const budgetFilter =
      period === 'yearly' ? { userId, year } : { userId, year, month };

    const [totalsAgg, expenseByCatAgg, budgets] = await Promise.all([
      Transaction.aggregate([
        { $match: { userId, date: { $gte: startDate, $lte: endDate } } },
        {
          $group: {
            _id: '$type',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
      Transaction.aggregate([
        {
          $match: {
            userId,
            type: 'expense',
            date: { $gte: startDate, $lte: endDate },
          },
        },
        { $group: { _id: '$category', spent: { $sum: '$amount' } } },
      ]),
      Budget.find(budgetFilter),
    ]);

    let totalIncome = 0;
    let totalExpenses = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const row of totalsAgg) {
      if (row._id === 'income') {
        totalIncome = round2(row.total);
        incomeCount = row.count;
      } else if (row._id === 'expense') {
        totalExpenses = round2(row.total);
        expenseCount = row.count;
      }
    }

    const netSavings = round2(totalIncome - totalExpenses);
    const savingsRate =
      totalIncome > 0
        ? Number(((netSavings / totalIncome) * 100).toFixed(1))
        : 0;

    // Aggregate budgets by category (supports both monthly and yearly views)
    const spentMap = new Map(
      expenseByCatAgg.map((item) => [item._id, round2(item.spent)])
    );
    const budgetByCat = new Map();
    for (const b of budgets) {
      budgetByCat.set(
        b.category,
        round2((budgetByCat.get(b.category) || 0) + b.monthlyLimit)
      );
    }

    let totalBudgeted = 0;
    let totalBudgetSpent = 0;

    const budgetUtilization = Array.from(budgetByCat.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([category, limit]) => {
        const spent = spentMap.get(category) || 0;
        const remaining = round2(limit - spent);
        const utilizationPercentage =
          limit > 0 ? Number(((spent / limit) * 100).toFixed(1)) : 0;

        let status = 'safe';
        if (utilizationPercentage >= 100) status = 'exceeded';
        else if (utilizationPercentage >= 80) status = 'warning';

        totalBudgeted += limit;
        totalBudgetSpent += spent;

        return {
          category,
          limit,
          spent,
          remaining,
          utilizationPercentage,
          status,
        };
      });

    return sendSuccess(res, 200, 'Analytics overview retrieved successfully', {
      filter: { period, year, ...(period === 'monthly' ? { month } : {}) },
      overview: {
        totalIncome,
        totalExpenses,
        netSavings,
        savingsRate,
        transactionCount: incomeCount + expenseCount,
        incomeCount,
        expenseCount,
        averageExpense:
          expenseCount > 0 ? round2(totalExpenses / expenseCount) : 0,
      },
      budgetSummary: {
        totalBudgeted: round2(totalBudgeted),
        totalSpent: round2(totalBudgetSpent),
        overallUtilization:
          totalBudgeted > 0
            ? Number(((totalBudgetSpent / totalBudgeted) * 100).toFixed(1))
            : 0,
      },
      budgetUtilization,
    });
  } catch (error) {
    return next(error);
  }
};

const getMonthlyAnalytics = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    const parsedYear = parseInt(req.query.year, 10);
    const year =
      parsedYear >= 2000 && parsedYear <= 2100
        ? parsedYear
        : now.getUTCFullYear();

    const yearStart = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
    const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));

    const agg = await Transaction.aggregate([
      { $match: { userId, date: { $gte: yearStart, $lte: yearEnd } } },
      {
        $group: {
          _id: { month: { $month: '$date' }, type: '$type' },
          total: { $sum: '$amount' },
        },
      },
    ]);

    const lookup = new Map();
    for (const row of agg) {
      lookup.set(`${row._id.month}-${row._id.type}`, round2(row.total));
    }

    let yearlyIncome = 0;
    let yearlyExpenses = 0;

    const months = MONTH_NAMES.map((label, idx) => {
      const m = idx + 1;
      const income = lookup.get(`${m}-income`) || 0;
      const expenses = lookup.get(`${m}-expense`) || 0;
      const savings = round2(income - expenses);
      const savingsRate =
        income > 0 ? Number(((savings / income) * 100).toFixed(1)) : 0;

      yearlyIncome += income;
      yearlyExpenses += expenses;

      return {
        month: m,
        label,
        income,
        expenses,
        savings,
        savingsRate,
      };
    });

    const yearlySavings = round2(yearlyIncome - yearlyExpenses);

    return sendSuccess(res, 200, 'Monthly analytics retrieved successfully', {
      year,
      months,
      yearlyTotals: {
        totalIncome: round2(yearlyIncome),
        totalExpenses: round2(yearlyExpenses),
        netSavings: yearlySavings,
        savingsRate:
          yearlyIncome > 0
            ? Number(((yearlySavings / yearlyIncome) * 100).toFixed(1))
            : 0,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getCategoryAnalytics = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { period, year, month, startDate, endDate } = resolvePeriod(req.query);
    const type = req.query.type === 'income' ? 'income' : 'expense';

    const agg = await Transaction.aggregate([
      {
        $match: {
          userId,
          type,
          date: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: '$category',
          amount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { amount: -1 } },
    ]);

    const grandTotal = agg.reduce((sum, item) => sum + item.amount, 0);

    const categories = agg.map((item) => {
      const amount = round2(item.amount);
      return {
        category: item._id,
        amount,
        count: item.count,
        percentage:
          grandTotal > 0
            ? Number(((amount / grandTotal) * 100).toFixed(1))
            : 0,
      };
    });

    return sendSuccess(res, 200, 'Category analytics retrieved successfully', {
      filter: { period, type, year, ...(period === 'monthly' ? { month } : {}) },
      totalAmount: round2(grandTotal),
      categories,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAnalyticsOverview,
  getMonthlyAnalytics,
  getCategoryAnalytics,
};
