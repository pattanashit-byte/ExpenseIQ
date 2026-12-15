const Transaction = require('../models/Transaction');
const { sendSuccess, sendError } = require('../utils/apiResponse');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createTransaction = async (req, res, next) => {
  try {
    const { title, amount, type, category, date, description } = req.body;

    const transaction = await Transaction.create({
      userId: req.user._id,
      title,
      amount,
      type,
      category,
      date,
      description,
    });

    return sendSuccess(res, 201, 'Transaction created successfully', {
      transaction,
    });
  } catch (error) {
    return next(error);
  }
};

const getTransactions = async (req, res, next) => {
  try {
    const {
      type,
      category,
      search,
      startDate,
      endDate,
      sort = 'date_desc',
      page = 1,
      limit = 20,
    } = req.query;

    const filter = { userId: req.user._id };

    if (type && ['income', 'expense'].includes(type)) {
      filter.type = type;
    }

    if (category && category.trim()) {
      filter.category = category.trim();
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { title: regex },
        { description: regex },
        { category: regex },
      ];
    }

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        const start = new Date(startDate);
        if (!Number.isNaN(start.getTime())) {
          start.setUTCHours(0, 0, 0, 0);
          filter.date.$gte = start;
        }
      }
      if (endDate) {
        const end = new Date(endDate);
        if (!Number.isNaN(end.getTime())) {
          end.setUTCHours(23, 59, 59, 999);
          filter.date.$lte = end;
        }
      }
      if (Object.keys(filter.date).length === 0) {
        delete filter.date;
      }
    }

    const sortMap = {
      date_desc: { date: -1, createdAt: -1 },
      date_asc: { date: 1, createdAt: 1 },
      amount_desc: { amount: -1, date: -1 },
      amount_asc: { amount: 1, date: -1 },
    };
    const sortOption = sortMap[sort] || sortMap.date_desc;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [transactions, total] = await Promise.all([
      Transaction.find(filter).sort(sortOption).skip(skip).limit(limitNum),
      Transaction.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Transactions retrieved successfully', {
      transactions,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getTransactionById = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!transaction) {
      return sendError(res, 404, 'Transaction not found');
    }

    return sendSuccess(res, 200, 'Transaction retrieved successfully', {
      transaction,
    });
  } catch (error) {
    return next(error);
  }
};

const updateTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!transaction) {
      return sendError(res, 404, 'Transaction not found');
    }

    const allowedFields = [
      'title',
      'amount',
      'type',
      'category',
      'date',
      'description',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        transaction[field] = req.body[field];
      }
    }

    await transaction.save();

    return sendSuccess(res, 200, 'Transaction updated successfully', {
      transaction,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!transaction) {
      return sendError(res, 404, 'Transaction not found');
    }

    return sendSuccess(res, 200, 'Transaction deleted successfully', {
      id: transaction._id,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
};
