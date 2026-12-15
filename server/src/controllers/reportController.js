const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { sendSuccess } = require('../utils/apiResponse');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const round2 = (num) => Number((num || 0).toFixed(2));

const escapeCsvField = (value) => {
  let str = value === null || value === undefined ? '' : String(value);
  // Prevent CSV formula injection in spreadsheet apps
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const getMonthlyReport = async (req, res, next) => {
  try {
    const userId = req.user._id;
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

    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const [transactions, budgets] = await Promise.all([
      Transaction.find({
        userId,
        date: { $gte: startDate, $lte: endDate },
      }).sort({ date: -1, createdAt: -1 }),
      Budget.find({ userId, month, year }).sort({ category: 1 }),
    ]);

    let totalIncome = 0;
    let totalExpenses = 0;
    const expenseCatMap = new Map();
    const incomeCatMap = new Map();

    for (const tx of transactions) {
      if (tx.type === 'income') {
        totalIncome += tx.amount;
        const curr = incomeCatMap.get(tx.category) || { amount: 0, count: 0 };
        curr.amount += tx.amount;
        curr.count += 1;
        incomeCatMap.set(tx.category, curr);
      } else {
        totalExpenses += tx.amount;
        const curr = expenseCatMap.get(tx.category) || { amount: 0, count: 0 };
        curr.amount += tx.amount;
        curr.count += 1;
        expenseCatMap.set(tx.category, curr);
      }
    }

    totalIncome = round2(totalIncome);
    totalExpenses = round2(totalExpenses);
    const netSavings = round2(totalIncome - totalExpenses);
    const savingsRate =
      totalIncome > 0
        ? Number(((netSavings / totalIncome) * 100).toFixed(1))
        : 0;

    const expenseCategories = Array.from(expenseCatMap.entries())
      .map(([category, info]) => ({
        category,
        amount: round2(info.amount),
        count: info.count,
        percentage:
          totalExpenses > 0
            ? Number(((info.amount / totalExpenses) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const incomeCategories = Array.from(incomeCatMap.entries())
      .map(([category, info]) => ({
        category,
        amount: round2(info.amount),
        count: info.count,
        percentage:
          totalIncome > 0
            ? Number(((info.amount / totalIncome) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const budgetComparison = budgets.map((b) => {
      const spent = round2(expenseCatMap.get(b.category)?.amount || 0);
      const remaining = round2(b.monthlyLimit - spent);
      const utilizationPercentage = Number(
        ((spent / b.monthlyLimit) * 100).toFixed(1)
      );
      let status = 'safe';
      if (utilizationPercentage >= 100) status = 'exceeded';
      else if (utilizationPercentage >= 80) status = 'warning';

      return {
        category: b.category,
        monthlyLimit: b.monthlyLimit,
        spent,
        remaining,
        utilizationPercentage,
        status,
      };
    });

    return sendSuccess(res, 200, 'Monthly report generated successfully', {
      period: {
        type: 'monthly',
        month,
        monthName: MONTH_NAMES[month - 1],
        year,
      },
      summary: {
        totalIncome,
        totalExpenses,
        netSavings,
        savingsRate,
        transactionCount: transactions.length,
      },
      expenseCategories,
      incomeCategories,
      budgetComparison,
      transactions,
    });
  } catch (error) {
    return next(error);
  }
};

const getYearlyReport = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    const parsedYear = parseInt(req.query.year, 10);
    const year =
      parsedYear >= 2000 && parsedYear <= 2100
        ? parsedYear
        : now.getUTCFullYear();

    const startDate = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));

    const [monthlyAgg, categoryAgg, topExpenses, totalTxCount] =
      await Promise.all([
        Transaction.aggregate([
          { $match: { userId, date: { $gte: startDate, $lte: endDate } } },
          {
            $group: {
              _id: { month: { $month: '$date' }, type: '$type' },
              total: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
        ]),
        Transaction.aggregate([
          { $match: { userId, date: { $gte: startDate, $lte: endDate } } },
          {
            $group: {
              _id: { type: '$type', category: '$category' },
              amount: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
          { $sort: { amount: -1 } },
        ]),
        Transaction.find({
          userId,
          type: 'expense',
          date: { $gte: startDate, $lte: endDate },
        })
          .sort({ amount: -1 })
          .limit(10),
        Transaction.countDocuments({
          userId,
          date: { $gte: startDate, $lte: endDate },
        }),
      ]);

    const monthLookup = new Map();
    for (const row of monthlyAgg) {
      monthLookup.set(`${row._id.month}-${row._id.type}`, round2(row.total));
    }

    let totalIncome = 0;
    let totalExpenses = 0;
    let bestSavingsMonth = null;
    let highestExpenseMonth = null;

    const monthlyBreakdown = MONTH_NAMES.map((monthName, idx) => {
      const m = idx + 1;
      const income = monthLookup.get(`${m}-income`) || 0;
      const expenses = monthLookup.get(`${m}-expense`) || 0;
      const savings = round2(income - expenses);

      totalIncome += income;
      totalExpenses += expenses;

      if (
        (income > 0 || expenses > 0) &&
        (!bestSavingsMonth || savings > bestSavingsMonth.savings)
      ) {
        bestSavingsMonth = { month: m, monthName, savings };
      }

      if (
        expenses > 0 &&
        (!highestExpenseMonth || expenses > highestExpenseMonth.expenses)
      ) {
        highestExpenseMonth = { month: m, monthName, expenses };
      }

      return {
        month: m,
        monthName,
        income,
        expenses,
        savings,
      };
    });

    totalIncome = round2(totalIncome);
    totalExpenses = round2(totalExpenses);
    const netSavings = round2(totalIncome - totalExpenses);
    const savingsRate =
      totalIncome > 0
        ? Number(((netSavings / totalIncome) * 100).toFixed(1))
        : 0;

    const expenseCategories = categoryAgg
      .filter((c) => c._id.type === 'expense')
      .map((c) => ({
        category: c._id.category,
        amount: round2(c.amount),
        count: c.count,
        percentage:
          totalExpenses > 0
            ? Number(((c.amount / totalExpenses) * 100).toFixed(1))
            : 0,
      }));

    const incomeCategories = categoryAgg
      .filter((c) => c._id.type === 'income')
      .map((c) => ({
        category: c._id.category,
        amount: round2(c.amount),
        count: c.count,
        percentage:
          totalIncome > 0
            ? Number(((c.amount / totalIncome) * 100).toFixed(1))
            : 0,
      }));

    return sendSuccess(res, 200, 'Yearly report generated successfully', {
      period: { type: 'yearly', year },
      summary: {
        totalIncome,
        totalExpenses,
        netSavings,
        savingsRate,
        transactionCount: totalTxCount,
        bestSavingsMonth,
        highestExpenseMonth,
      },
      monthlyBreakdown,
      expenseCategories,
      incomeCategories,
      topExpenses,
    });
  } catch (error) {
    return next(error);
  }
};

const exportReportCsv = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    const reportType = req.query.type === 'yearly' ? 'yearly' : 'monthly';
    const parsedYear = parseInt(req.query.year, 10);
    const parsedMonth = parseInt(req.query.month, 10);

    const year =
      parsedYear >= 2000 && parsedYear <= 2100
        ? parsedYear
        : now.getUTCFullYear();
    const month =
      parsedMonth >= 1 && parsedMonth <= 12
        ? parsedMonth
        : now.getUTCMonth() + 1;

    const startDate =
      reportType === 'yearly'
        ? new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0))
        : new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const endDate =
      reportType === 'yearly'
        ? new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999))
        : new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const transactions = await Transaction.find({
      userId,
      date: { $gte: startDate, $lte: endDate },
    }).sort({ date: -1, createdAt: -1 });

    let totalIncome = 0;
    let totalExpenses = 0;

    const lines = ['Date,Title,Type,Category,Amount,Description'];

    for (const tx of transactions) {
      if (tx.type === 'income') totalIncome += tx.amount;
      else totalExpenses += tx.amount;

      const dateStr = tx.date.toISOString().split('T')[0];
      lines.push(
        [
          escapeCsvField(dateStr),
          escapeCsvField(tx.title),
          escapeCsvField(tx.type),
          escapeCsvField(tx.category),
          tx.amount.toFixed(2),
          escapeCsvField(tx.description || ''),
        ].join(',')
      );
    }

    lines.push('');
    lines.push(`Summary,Total Income,,,${round2(totalIncome).toFixed(2)},`);
    lines.push(`Summary,Total Expenses,,,${round2(totalExpenses).toFixed(2)},`);
    lines.push(
      `Summary,Net Savings,,,${round2(totalIncome - totalExpenses).toFixed(2)},`
    );

    const fileSuffix =
      reportType === 'yearly'
        ? `${year}`
        : `${year}-${String(month).padStart(2, '0')}`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="expenseiq-report-${fileSuffix}.csv"`
    );

    return res.status(200).send(lines.join('\n'));
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getMonthlyReport,
  getYearlyReport,
  exportReportCsv,
};
