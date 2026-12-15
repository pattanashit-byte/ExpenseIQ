const mongoose = require('mongoose');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const {
  createCategorySchema,
  updateCategorySchema,
} = require('../validators/categoryValidator');
const {
  getDefaultCategories,
  findDefaultCategoryName,
  isValidCategoryForUser,
} = require('../utils/categoryResolver');

function formatZodErrors(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}

// GET /api/categories?type=income|expense
exports.getCategories = async (req, res, next) => {
  try {
    const { type } = req.query;
    const filter = { userId: req.user._id };
    if (type === 'income' || type === 'expense') {
      filter.type = type;
    }

    const [customDocs, usageAgg] = await Promise.all([
      Category.find(filter).sort({ type: 1, name: 1 }).lean(),
      Transaction.aggregate([
        { $match: { userId: new mongoose.Types.ObjectId(req.user._id) } },
        {
          $group: {
            _id: { type: '$type', category: '$category' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const usageMap = new Map();
    for (const row of usageAgg) {
      usageMap.set(`${row._id.type}:${row._id.category.toLowerCase()}`, row.count);
    }

    const custom = customDocs.map((doc) => ({
      _id: doc._id,
      id: String(doc._id),
      name: doc.name,
      type: doc.type,
      icon: doc.icon,
      color: doc.color,
      isCustom: true,
      usageCount: usageMap.get(`${doc.type}:${doc.name.toLowerCase()}`) || 0,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    }));

    const defaults = getDefaultCategories(
      type === 'income' || type === 'expense' ? type : undefined
    ).map((item) => ({
      ...item,
      usageCount: usageMap.get(`${item.type}:${item.name.toLowerCase()}`) || 0,
    }));

    return res.status(200).json({
      success: true,
      message: 'Categories fetched successfully',
      data: {
        defaults,
        custom,
        categories: [...defaults, ...custom],
      },
    });
  } catch (err) {
    return next(err);
  }
};

// POST /api/categories
exports.createCategory = async (req, res, next) => {
  try {
    const parsed = createCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const { name, type, icon, color } = parsed.data;

    // Prevent colliding with a predefined default category of the same type
    if (findDefaultCategoryName(type, name)) {
      return res.status(409).json({
        success: false,
        message: `"${name}" already exists as a default ${type} category`,
      });
    }

    const existing = await Category.findOne({
      userId: req.user._id,
      type,
      normalizedName: name.toLowerCase(),
    }).lean();

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `You already have a custom ${type} category named "${existing.name}"`,
      });
    }

    const created = await Category.create({
      userId: req.user._id,
      name,
      normalizedName: name.toLowerCase(),
      type,
      icon,
      color,
    });

    return res.status(201).json({
      success: true,
      message: 'Custom category created successfully',
      data: {
        category: {
          _id: created._id,
          id: String(created._id),
          name: created.name,
          type: created.type,
          icon: created.icon,
          color: created.color,
          isCustom: true,
          usageCount: 0,
        },
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A custom category with that name and type already exists',
      });
    }
    return next(err);
  }
};

// PUT /api/categories/:id
exports.updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category ID',
      });
    }

    const parsed = updateCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const category = await Category.findOne({
      _id: id,
      userId: req.user._id,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Custom category not found',
      });
    }

    const oldName = category.name;
    const { name, icon, color } = parsed.data;

    if (name && name.toLowerCase() !== category.normalizedName) {
      if (findDefaultCategoryName(category.type, name)) {
        return res.status(409).json({
          success: false,
          message: `"${name}" already exists as a default ${category.type} category`,
        });
      }

      const duplicate = await Category.findOne({
        userId: req.user._id,
        type: category.type,
        normalizedName: name.toLowerCase(),
        _id: { $ne: category._id },
      }).lean();

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `You already have a custom ${category.type} category named "${duplicate.name}"`,
        });
      }

      category.name = name;
      category.normalizedName = name.toLowerCase();
    }

    if (icon) category.icon = icon;
    if (color) category.color = color;

    await category.save();

    // Keep linked transactions & budgets synchronized when renamed
    if (name && oldName !== category.name) {
      await Promise.all([
        Transaction.updateMany(
          { userId: req.user._id, type: category.type, category: oldName },
          { $set: { category: category.name } }
        ),
        category.type === 'expense'
          ? Budget.updateMany(
              { userId: req.user._id, category: oldName },
              { $set: { category: category.name } }
            )
          : Promise.resolve(),
      ]);
    }

    const usageCount = await Transaction.countDocuments({
      userId: req.user._id,
      type: category.type,
      category: category.name,
    });

    return res.status(200).json({
      success: true,
      message: 'Custom category updated successfully',
      data: {
        category: {
          _id: category._id,
          id: String(category._id),
          name: category.name,
          type: category.type,
          icon: category.icon,
          color: category.color,
          isCustom: true,
          usageCount,
        },
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A custom category with that name and type already exists',
      });
    }
    return next(err);
  }
};

// DELETE /api/categories/:id?reassignTo=Other
exports.deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category ID',
      });
    }

    const category = await Category.findOne({
      _id: id,
      userId: req.user._id,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Custom category not found',
      });
    }

    const [transactionCount, budgetCount] = await Promise.all([
      Transaction.countDocuments({
        userId: req.user._id,
        type: category.type,
        category: category.name,
      }),
      category.type === 'expense'
        ? Budget.countDocuments({
            userId: req.user._id,
            category: category.name,
          })
        : Promise.resolve(0),
    ]);

    const reassignTo = String(
      req.query.reassignTo || req.body?.reassignTo || ''
    ).trim();

    if (transactionCount > 0 || budgetCount > 0) {
      if (!reassignTo) {
        return res.status(409).json({
          success: false,
          code: 'CATEGORY_IN_USE',
          message: `Cannot delete "${category.name}" because it is used by ${transactionCount} transaction(s)${
            budgetCount > 0 ? ` and ${budgetCount} budget(s)` : ''
          }. Choose a category to reassign them to first.`,
          data: {
            transactionCount,
            budgetCount,
            categoryName: category.name,
            categoryType: category.type,
          },
        });
      }

      if (reassignTo.toLowerCase() === category.normalizedName) {
        return res.status(400).json({
          success: false,
          message: 'Reassignment target must be a different category',
        });
      }

      const targetCheck = await isValidCategoryForUser(
        req.user._id,
        category.type,
        reassignTo
      );

      if (!targetCheck.valid) {
        return res.status(400).json({
          success: false,
          message: `"${reassignTo}" is not a valid ${category.type} category for reassignment`,
        });
      }

      if (transactionCount > 0) {
        await Transaction.updateMany(
          {
            userId: req.user._id,
            type: category.type,
            category: category.name,
          },
          { $set: { category: targetCheck.resolvedName } }
        );
      }

      if (budgetCount > 0) {
        const oldBudgets = await Budget.find({
          userId: req.user._id,
          category: category.name,
        });

        for (const b of oldBudgets) {
          const targetExists = await Budget.findOne({
            userId: req.user._id,
            category: targetCheck.resolvedName,
            month: b.month,
            year: b.year,
          }).lean();

          if (targetExists) {
            await Budget.deleteOne({ _id: b._id });
          } else {
            b.category = targetCheck.resolvedName;
            await b.save();
          }
        }
      }
    }

    await Category.deleteOne({ _id: category._id });

    return res.status(200).json({
      success: true,
      message: reassignTo
        ? `Category "${category.name}" deleted and records reassigned to "${reassignTo}"`
        : `Category "${category.name}" deleted successfully`,
      data: {
        deletedId: String(category._id),
        reassignedTransactions: transactionCount,
        reassignedBudgets: budgetCount,
      },
    });
  } catch (err) {
    return next(err);
  }
};
