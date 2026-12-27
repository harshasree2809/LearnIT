const mongoose = require('mongoose');

// Stored in the "admins" collection (added manually in MongoDB)
const adminSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    role: {
      type: String,
      default: 'admin',
      immutable: true,
    },
  },
  {
    timestamps: true,
    collection: 'admins',
  }
);

module.exports = mongoose.model('Admin', adminSchema);
