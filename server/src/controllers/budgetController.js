const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { sendSuccess, sendError } = require('../utils/apiResponse');

const createBudget = async (req, res, next) => {
  try {
    const { category, monthlyLimit, month, year } = req.body;

    const existing = await Budget.findOne({
      userId: req.user._id,
      category,
      month,
      year,
    });

    if (existing) {
      return sendError(
        res,
        409,
        `A budget for ${category} in ${month}/${year} already exists`
      );
    }

    const budget = await Budget.create({
      userId: req.user._id,
      category,
      monthlyLimit,
      month,
      year,
    });

    return sendSuccess(res, 201, 'Budget created successfully', { budget });
  } catch (error) {
    return next(error);
  }
};

const getBudgets = async (req, res, next) => {
  try {
    const { month, year } = req.query;
    const filter = { userId: req.user._id };

    const parsedMonth = month ? parseInt(month, 10) : null;
    const parsedYear = year ? parseInt(year, 10) : null;

    if (parsedMonth && parsedMonth >= 1 && parsedMonth <= 12) {
      filter.month = parsedMonth;
    }

    if (parsedYear && parsedYear >= 2000 && parsedYear <= 2100) {
      filter.year = parsedYear;
    }

    const budgets = await Budget.find(filter).sort({
      year: -1,
      month: -1,
      category: 1,
    });

    // Build date match for expense aggregation
    const txMatch = {
      userId: req.user._id,
      type: 'expense',
    };

    if (parsedYear && parsedMonth) {
      const start = new Date(Date.UTC(parsedYear, parsedMonth - 1, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(parsedYear, parsedMonth, 0, 23, 59, 59, 999));
      txMatch.date = { $gte: start, $lte: end };
    } else if (parsedYear) {
      const start = new Date(Date.UTC(parsedYear, 0, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(parsedYear, 11, 31, 23, 59, 59, 999));
      txMatch.date = { $gte: start, $lte: end };
    }

    const spendingAgg = await Transaction.aggregate([
      { $match: txMatch },
      {
        $group: {
          _id: {
            category: '$category',
            year: { $year: '$date' },
            month: { $month: '$date' },
          },
          spent: { $sum: '$amount' },
        },
      },
    ]);

    const spentMap = new Map();
    for (const item of spendingAgg) {
      const key = `${item._id.year}-${item._id.month}-${item._id.category}`;
      spentMap.set(key, item.spent);
    }

    let totalBudgeted = 0;
    let totalSpent = 0;
    let warningCount = 0;
    let exceededCount = 0;

    const enrichedBudgets = budgets.map((b) => {
      const key = `${b.year}-${b.month}-${b.category}`;
      const spent = Number((spentMap.get(key) || 0).toFixed(2));
      const remaining = Number((b.monthlyLimit - spent).toFixed(2));
      const utilizationPercentage = Number(
        ((spent / b.monthlyLimit) * 100).toFixed(1)
      );

      let status = 'safe';
      if (utilizationPercentage >= 100) {
        status = 'exceeded';
        exceededCount += 1;
      } else if (utilizationPercentage >= 80) {
        status = 'warning';
        warningCount += 1;
      }

      totalBudgeted += b.monthlyLimit;
      totalSpent += spent;

      return {
        ...b.toJSON(),
        spent,
        remaining,
        utilizationPercentage,
        status,
      };
    });

    const summary = {
      totalBudgeted: Number(totalBudgeted.toFixed(2)),
      totalSpent: Number(totalSpent.toFixed(2)),
      totalRemaining: Number((totalBudgeted - totalSpent).toFixed(2)),
      overallUtilization:
        totalBudgeted > 0
          ? Number(((totalSpent / totalBudgeted) * 100).toFixed(1))
          : 0,
      warningCount,
      exceededCount,
    };

    return sendSuccess(res, 200, 'Budgets retrieved successfully', {
      budgets: enrichedBudgets,
      summary,
    });
  } catch (error) {
    return next(error);
  }
};

const updateBudget = async (req, res, next) => {
  try {
    const budget = await Budget.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!budget) {
      return sendError(res, 404, 'Budget not found');
    }

    budget.monthlyLimit = req.body.monthlyLimit;
    await budget.save();

    return sendSuccess(res, 200, 'Budget updated successfully', { budget });
  } catch (error) {
    return next(error);
  }
};

const deleteBudget = async (req, res, next) => {
  try {
    const budget = await Budget.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!budget) {
      return sendError(res, 404, 'Budget not found');
    }

    return sendSuccess(res, 200, 'Budget deleted successfully', {
      id: budget._id,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createBudget,
  getBudgets,
  updateBudget,
  deleteBudget,
};
