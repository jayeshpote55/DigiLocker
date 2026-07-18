const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Enter a valid email address'],
    },
    // Digilocker-style unique account id, e.g. SV-847213
    accountId: {
      type: String,
      unique: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 8,
      select: false,
    },
    avatarColor: {
      type: String,
      default: () => {
        const colors = ['#38BDF8', '#F5B942', '#34D399', '#F472B6', '#A78BFA', '#FB923C'];
        return colors[Math.floor(Math.random() * colors.length)];
      },
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    loginHistory: [
      {
        at: { type: Date, default: Date.now },
        ip: String,
      },
    ],
  },
  { timestamps: true }
);

userSchema.pre('save', async function preSave(next) {
  if (!this.accountId) {
    this.accountId = 'SV-' + Math.floor(100000 + Math.random() * 900000);
  }
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id,
    fullName: this.fullName,
    email: this.email,
    accountId: this.accountId,
    phone: this.phone,
    avatarColor: this.avatarColor,
    lastLogin: this.lastLogin,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
