const mongoose = require('mongoose');

const ACCOUNT_GROUPS = [
  'Cash',
  'Accounts',
  'Card',
  'Debit Card',
  'Savings',
  'Top-Up/Prepaid',
  'Investments',
  'Overdrafts',
  'Loan',
  'Insurance',
  'Others',
];

const LIABILITY_GROUPS = new Set(['Card', 'Overdrafts', 'Loan']);
const INVESTMENT_GROUPS = new Set(['Investments', 'Insurance']);

function deriveAccountType(group) {
  if (LIABILITY_GROUPS.has(group)) return 'liability';
  if (INVESTMENT_GROUPS.has(group)) return 'investment';
  return 'asset';
}

const accountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    group: {
      type: String,
      enum: ACCOUNT_GROUPS,
      required: [true, 'Account group is required'],
    },
    name: {
      type: String,
      required: [true, 'Account name is required'],
      trim: true,
      minlength: [2, 'Account name must be at least 2 characters'],
      maxlength: [60, 'Account name cannot exceed 60 characters'],
    },
    normalizedName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    initialBalance: {
      type: Number,
      required: true,
      default: 0,
    },
    currentBalance: {
      type: Number,
      required: true,
      default: 0,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [200, 'Description cannot exceed 200 characters'],
      default: '',
    },
    icon: {
      type: String,
      trim: true,
      default: 'Wallet',
      maxlength: 40,
    },
    color: {
      type: String,
      trim: true,
      default: '#6366f1',
      match: [/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex code like #6366f1'],
    },
    accountType: {
      type: String,
      enum: ['asset', 'investment', 'liability'],
      required: true,
      default: 'asset',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

accountSchema.pre('validate', function syncDerivedFields() {
  if (this.name) {
    this.name = this.name.trim();
    this.normalizedName = this.name.toLowerCase();
  }
  if (this.group) {
    this.accountType = deriveAccountType(this.group);
  }
});

// Prevent duplicate active account names for the same user
accountSchema.index(
  { userId: 1, normalizedName: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

const Account = mongoose.model('Account', accountSchema);
Account.ACCOUNT_GROUPS = ACCOUNT_GROUPS;
Account.LIABILITY_GROUPS = LIABILITY_GROUPS;
Account.INVESTMENT_GROUPS = INVESTMENT_GROUPS;
Account.deriveAccountType = deriveAccountType;

module.exports = Account;
