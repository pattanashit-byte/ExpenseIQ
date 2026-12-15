const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { sendSuccess } = require('../utils/apiResponse');

const MONTH_SHORT_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const round2 = (num) => Number((num || 0).toFixed(2));

const getDashboardSummary = async (req, res, next) => {
  try {
    const now = new Date();
    const parsedMonth = parseInt(req.query.month, 10);
    const parsedYear = parseInt(req.query.year, 10);

    const month =
      parsedMonth >= 1 && parsedMonth <= 12
        ? parsedMonth
        : now.getUTCMonth() + 1;
    const year =
      parsedYear >= 2000 && parsedYear <= 2100
        ? parsedYear
        : now.getUTCFullYear();

    const userId = req.user._id;

    // Selected month range
    const monthStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const monthEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    // 6-month window ending at selected month
    const trendStart = new Date(Date.UTC(year, month - 6, 1, 0, 0, 0, 0));

    const [
      allTimeAgg,
      monthlyAgg,
      categoryAgg,
      trendAgg,
      monthBudgets,
    ] = await Promise.all([
      // 1. All-time income vs expenses
      Transaction.aggregate([
        { $match: { userId } },
        { $group: { _id: '$type', total: { $sum: '$amount' } } },
      ]),
      // 2. Selected month income vs expenses
      Transaction.aggregate([
        { $match: { userId, date: { $gte: monthStart, $lte: monthEnd } } },
        { $group: { _id: '$type', total: { $sum: '$amount' } } },
      ]),
      // 3. Selected month expense category breakdown
      Transaction.aggregate([
        {
          $match: {
            userId,
            type: 'expense',
            date: { $gte: monthStart, $lte: monthEnd },
          },
        },
        { $group: { _id: '$category', amount: { $sum: '$amount' } } },
        { $sort: { amount: -1 } },
      ]),
      // 4. Last 6 months income vs expenses
      Transaction.aggregate([
        { $match: { userId, date: { $gte: trendStart, $lte: monthEnd } } },
        {
          $group: {
            _id: {
              year: { $year: '$date' },
              month: { $month: '$date' },
              type: '$type',
            },
            total: { $sum: '$amount' },
          },
        },
      ]),
      // 5. Budgets for selected month
      Budget.find({ userId, month, year }).sort({ category: 1 }),
    ]);

    // Extract all-time totals
    let totalIncome = 0;
    let totalExpenses = 0;
    for (const row of allTimeAgg) {
      if (row._id === 'income') totalIncome = round2(row.total);
      if (row._id === 'expense') totalExpenses = round2(row.total);
    }
    const availableBalance = round2(totalIncome - totalExpenses);

    // Extract monthly totals
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    for (const row of monthlyAgg) {
      if (row._id === 'income') monthlyIncome = round2(row.total);
      if (row._id === 'expense') monthlyExpenses = round2(row.total);
    }
    const monthlySavings = round2(monthlyIncome - monthlyExpenses);
    const savingsRate =
      monthlyIncome > 0
        ? Number(((monthlySavings / monthlyIncome) * 100).toFixed(1))
        : 0;

    // Build category breakdown & lookup map for budgets
    const categorySpentMap = new Map();
    const categoryBreakdown = categoryAgg.map((item) => {
      const amount = round2(item.amount);
      categorySpentMap.set(item._id, amount);
      return {
        category: item._id,
        amount,
        percentage:
          monthlyExpenses > 0
            ? Number(((amount / monthlyExpenses) * 100).toFixed(1))
            : 0,
      };
    });

    // Build 6-month trend array (chronological, zero-filled)
    const trendLookup = new Map();
    for (const row of trendAgg) {
      const key = `${row._id.year}-${row._id.month}-${row._id.type}`;
      trendLookup.set(key, round2(row.total));
    }

    const monthlyTrend = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(year, month - 1 - i, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth() + 1;
      const inc = trendLookup.get(`${y}-${m}-income`) || 0;
      const exp = trendLookup.get(`${y}-${m}-expense`) || 0;
      monthlyTrend.push({
        year: y,
        month: m,
        label: `${MONTH_SHORT_NAMES[m - 1]} ${y}`,
        income: inc,
        expenses: exp,
        savings: round2(inc - exp),
      });
    }

    // Build budget utilization for selected month
    let totalBudgeted = 0;
    let totalBudgetSpent = 0;
    const budgetItems = monthBudgets.map((b) => {
      const spent = categorySpentMap.get(b.category) || 0;
      const remaining = round2(b.monthlyLimit - spent);
      const utilizationPercentage = Number(
        ((spent / b.monthlyLimit) * 100).toFixed(1)
      );
      let status = 'safe';
      if (utilizationPercentage >= 100) status = 'exceeded';
      else if (utilizationPercentage >= 80) status = 'warning';

      totalBudgeted += b.monthlyLimit;
      totalBudgetSpent += spent;

      return {
        _id: b._id,
        category: b.category,
        monthlyLimit: b.monthlyLimit,
        spent,
        remaining,
        utilizationPercentage,
        status,
      };
    });

    const budgetUtilization = {
      totalBudgeted: round2(totalBudgeted),
      totalSpent: round2(totalBudgetSpent),
      totalRemaining: round2(totalBudgeted - totalBudgetSpent),
      overallUtilization:
        totalBudgeted > 0
          ? Number(((totalBudgetSpent / totalBudgeted) * 100).toFixed(1))
          : 0,
      items: budgetItems,
    };

    return sendSuccess(res, 200, 'Dashboard summary retrieved successfully', {
      period: { month, year },
      totals: {
        totalIncome,
        totalExpenses,
        availableBalance,
        monthlyIncome,
        monthlyExpenses,
        monthlySavings,
        savingsRate,
      },
      categoryBreakdown,
      monthlyTrend,
      budgetUtilization,
    });
  } catch (error) {
    return next(error);
  }
};

const getRecentTransactions = async (req, res, next) => {
  try {
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 5));

    const transactions = await Transaction.find({ userId: req.user._id })
      .sort({ date: -1, createdAt: -1 })
      .limit(limit);

    return sendSuccess(res, 200, 'Recent transactions retrieved successfully', {
      transactions,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getDashboardSummary,
  getRecentTransactions,
};
