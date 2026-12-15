const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    pendingEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
      select: false,
    },
    mobileNumber: {
      type: String,
      trim: true,
      default: null,
    },
    mobileVerified: {
      type: Boolean,
      default: false,
    },
    pendingMobileNumber: {
      type: String,
      trim: true,
      default: null,
      select: false,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [240, 'Bio cannot exceed 240 characters'],
      default: '',
    },
    preferredLoginMethod: {
      type: String,
      enum: ['email', 'otp'],
      default: 'email',
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.password;
        delete ret.pendingEmail;
        delete ret.pendingMobileNumber;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Unique verified mobile number index (allows multiple users with null/unverified mobile)
userSchema.index(
  { mobileNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      mobileVerified: true,
      mobileNumber: { $type: 'string' },
    },
  }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);

  if (!this.isNew) {
    this.passwordChangedAt = new Date(Date.now() - 1000);
  }
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
