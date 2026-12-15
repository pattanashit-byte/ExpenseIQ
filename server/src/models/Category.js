const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [2, 'Category name must be at least 2 characters'],
      maxlength: [40, 'Category name cannot exceed 40 characters'],
    },
    normalizedName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: [true, 'Category type is required'],
    },
    icon: {
      type: String,
      trim: true,
      default: 'Tag',
      maxlength: 40,
    },
    color: {
      type: String,
      trim: true,
      default: '#6366f1',
      match: [/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex code like #6366f1'],
    },
  },
  {
    timestamps: true,
  }
);

categorySchema.pre('validate', function normalizeCategoryName() {
  if (this.name) {
    this.name = this.name.trim();
    this.normalizedName = this.name.toLowerCase();
  }
});

// Prevent duplicate category names per user & type (case-insensitive)
categorySchema.index(
  { userId: 1, type: 1, normalizedName: 1 },
  { unique: true }
);

module.exports = mongoose.model('Category', categorySchema);
