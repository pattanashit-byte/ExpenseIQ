const mongoose = require('mongoose');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');
const {
  createAccountSchema,
  updateAccountSchema,
  transferSchema,
} = require('../validators/accountValidator');
const { roundMoney, summarizeAccounts } = require('../utils/accountMetrics');

function formatZodErrors(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}

// POST /api/accounts
exports.createAccount = async (req, res, next) => {
  try {
    const parsed = createAccountSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const { group, name, initialBalance, description, icon, color } = parsed.data;
    const existing = await Account.findOne({
      userId: req.user._id,
      normalizedName: name.toLowerCase(),
      isActive: true,
    }).lean();

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `You already have an active account named "${existing.name}"`,
      });
    }

    const roundedInitial = roundMoney(initialBalance);
    const account = await Account.create({
      userId: req.user._id,
      group,
      name,
      normalizedName: name.toLowerCase(),
      initialBalance: roundedInitial,
      currentBalance: roundedInitial,
      description,
      icon,
      color,
      accountType: Account.deriveAccountType(group),
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: { account },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An active account with that name already exists',
      });
    }
    return next(err);
  }
};

// GET /api/accounts?includeArchived=false
exports.getAccounts = async (req, res, next) => {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    const filter = { userId: req.user._id };
    if (!includeArchived) {
      filter.isActive = true;
    }

    const accounts = await Account.find(filter)
      .sort({ group: 1, name: 1 })
      .lean();

    const summary = summarizeAccounts(accounts);

    return res.status(200).json({
      success: true,
      message: 'Accounts fetched successfully',
      data: {
        accounts,
        summary,
        groups: Account.ACCOUNT_GROUPS,
      },
    });
  } catch (err) {
    return next(err);
  }
};

// GET /api/accounts/:id
exports.getAccountById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid account ID' });
    }

    const account = await Account.findOne({
      _id: id,
      userId: req.user._id,
    }).lean();

    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    const transactionCount = await Transaction.countDocuments({
      userId: req.user._id,
      $or: [{ accountId: account._id }, { toAccountId: account._id }],
    });

    return res.status(200).json({
      success: true,
      message: 'Account fetched successfully',
      data: { account, transactionCount },
    });
  } catch (err) {
    return next(err);
  }
};

// PUT /api/accounts/:id
exports.updateAccount = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid account ID' });
    }

    const parsed = updateAccountSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const account = await Account.findOne({
      _id: id,
      userId: req.user._id,
    });

    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    const { group, name, description, icon, color, isActive } = parsed.data;

    if (name && name.toLowerCase() !== account.normalizedName) {
      const duplicate = await Account.findOne({
        userId: req.user._id,
        normalizedName: name.toLowerCase(),
        isActive: true,
        _id: { $ne: account._id },
      }).lean();

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `You already have an active account named "${duplicate.name}"`,
        });
      }
      account.name = name;
      account.normalizedName = name.toLowerCase();
    }

    if (group) {
      account.group = group;
      account.accountType = Account.deriveAccountType(group);
    }
    if (description !== undefined) account.description = description;
    if (icon) account.icon = icon;
    if (color) account.color = color;
    if (typeof isActive === 'boolean') account.isActive = isActive;

    await account.save();

    return res.status(200).json({
      success: true,
      message: 'Account updated successfully',
      data: { account },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An active account with that name already exists',
      });
    }
    return next(err);
  }
};

// DELETE /api/accounts/:id?archive=true&reassignTo=<accountId>
exports.deleteAccount = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid account ID' });
    }

    const account = await Account.findOne({
      _id: id,
      userId: req.user._id,
    });

    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    const txCount = await Transaction.countDocuments({
      userId: req.user._id,
      $or: [{ accountId: account._id }, { toAccountId: account._id }],
    });

    const archiveMode = req.query.archive === 'true';
    const reassignTo = String(req.query.reassignTo || '').trim();

    if (txCount > 0) {
      if (archiveMode) {
        account.isActive = false;
        await account.save();
        return res.status(200).json({
          success: true,
          message: `Account "${account.name}" archived safely while preserving ${txCount} transaction(s)`,
          data: { archived: true, account },
        });
      }

      if (reassignTo) {
        if (!mongoose.Types.ObjectId.isValid(reassignTo) || reassignTo === String(account._id)) {
          return res.status(400).json({
            success: false,
            message: 'Please provide a valid target account ID for reassignment',
          });
        }

        const targetAccount = await Account.findOne({
          _id: reassignTo,
          userId: req.user._id,
          isActive: true,
        });

        if (!targetAccount) {
          return res.status(404).json({
            success: false,
            message: 'Target reassignment account not found',
          });
        }

        await Transaction.updateMany(
          { userId: req.user._id, accountId: account._id },
          { $set: { accountId: targetAccount._id } }
        );
        await Transaction.updateMany(
          { userId: req.user._id, toAccountId: account._id },
          { $set: { toAccountId: targetAccount._id } }
        );

        await Account.deleteOne({ _id: account._id });

        return res.status(200).json({
          success: true,
          message: `Account "${account.name}" deleted and ${txCount} transaction(s) reassigned to "${targetAccount.name}"`,
          data: { deletedId: String(account._id), reassignedCount: txCount },
        });
      }

      return res.status(409).json({
        success: false,
        code: 'ACCOUNT_IN_USE',
        message: `Cannot delete "${account.name}" because it is linked to ${txCount} transaction(s). Archive it or reassign those transactions first.`,
        data: { transactionCount: txCount, accountName: account.name },
      });
    }

    await Account.deleteOne({ _id: account._id });

    return res.status(200).json({
      success: true,
      message: `Account "${account.name}" deleted successfully`,
      data: { deletedId: String(account._id) },
    });
  } catch (err) {
    return next(err);
  }
};

// POST /api/accounts/transfer
exports.transferBetweenAccounts = async (req, res, next) => {
  try {
    const parsed = transferSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const { fromAccountId, toAccountId, amount, date, notes } = parsed.data;
    if (
      !mongoose.Types.ObjectId.isValid(fromAccountId) ||
      !mongoose.Types.ObjectId.isValid(toAccountId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid source or destination account ID',
      });
    }

    const transferAmount = roundMoney(amount);

    // Pre-check ownership and balance before opening a write transaction
    const [sourceCheck, destCheck] = await Promise.all([
      Account.findOne({ _id: fromAccountId, userId: req.user._id, isActive: true }).lean(),
      Account.findOne({ _id: toAccountId, userId: req.user._id, isActive: true }).lean(),
    ]);

    if (!sourceCheck || !destCheck) {
      return res.status(404).json({
        success: false,
        message: 'Source or destination account not found',
      });
    }

    const allowsOverdraft = sourceCheck.group === 'Overdrafts';
    if (
      !allowsOverdraft &&
      sourceCheck.accountType !== 'liability' &&
      sourceCheck.currentBalance < transferAmount
    ) {
      return res.status(400).json({
        success: false,
        message: `Insufficient balance in "${sourceCheck.name}" (available: ${sourceCheck.currentBalance})`,
      });
    }

    let resultPayload = null;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const source = await Account.findOne({ _id: fromAccountId, userId: req.user._id, isActive: true }).session(session);
        const destination = await Account.findOne({ _id: toAccountId, userId: req.user._id, isActive: true }).session(session);

        if (source.accountType === 'liability') {
          source.currentBalance = roundMoney(source.currentBalance + transferAmount);
        } else {
          source.currentBalance = roundMoney(source.currentBalance - transferAmount);
        }

        if (destination.accountType === 'liability') {
          destination.currentBalance = roundMoney(destination.currentBalance - transferAmount);
        } else {
          destination.currentBalance = roundMoney(destination.currentBalance + transferAmount);
        }

        await source.save({ session });
        await destination.save({ session });

        const [transferTx] = await Transaction.create(
          [
            {
              userId: req.user._id,
              title: `Transfer: ${source.name} → ${destination.name}`,
              amount: transferAmount,
              type: 'transfer',
              category: 'Transfer',
              accountId: source._id,
              toAccountId: destination._id,
              date: date ? new Date(date) : new Date(),
              notes: notes || `Transfer from ${source.name} to ${destination.name}`,
            },
          ],
          { session }
        );

        resultPayload = {
          transfer: transferTx,
          fromAccount: source,
          toAccount: destination,
        };
      });
    } finally {
      await session.endSession();
    }

    return res.status(201).json({
      success: true,
      message: 'Transfer completed successfully',
      data: resultPayload,
    });
  } catch (err) {
    console.error('[transferBetweenAccounts error]:', err.name, err.message);
    return next(err);
  }
};

// GET /api/accounts/:id/history
exports.getAccountHistory = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid account ID' });
    }

    const account = await Account.findOne({
      _id: id,
      userId: req.user._id,
    }).lean();

    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    const transactions = await Transaction.find({
      userId: req.user._id,
      $or: [{ accountId: account._id }, { toAccountId: account._id }],
    })
      .sort({ date: -1, createdAt: -1 })
      .limit(50)
      .lean();

    // Compute running balance timeline chronologically from initialBalance
    const chronological = [...transactions].reverse();
    let running = roundMoney(account.initialBalance);
    const history = chronological.map((tx) => {
      const amt = Number(tx.amount) || 0;
      const isSource = String(tx.accountId) === String(account._id);
      const isDest = String(tx.toAccountId) === String(account._id);

      let delta = 0;
      if (tx.type === 'income' && isSource) {
        delta = account.accountType === 'liability' ? -amt : amt;
      } else if (tx.type === 'expense' && isSource) {
        delta = account.accountType === 'liability' ? amt : -amt;
      } else if (tx.type === 'transfer') {
        if (isSource) delta = account.accountType === 'liability' ? amt : -amt;
        if (isDest) delta = account.accountType === 'liability' ? -amt : amt;
      }

      running = roundMoney(running + delta);
      return {
        transactionId: tx._id,
        title: tx.title,
        type: tx.type,
        category: tx.category,
        amount: amt,
        delta: roundMoney(delta),
        balanceAfter: running,
        date: tx.date,
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Account history fetched successfully',
      data: {
        account,
        transactions,
        balanceHistory: history,
      },
    });
  } catch (err) {
    return next(err);
  }
};
