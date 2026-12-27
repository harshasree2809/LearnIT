const mongoose = require('mongoose');

// Stored in the "instructors" collection
// Registration starts with status = "pending".
// Instructor CANNOT log in until Admin sets status = "active".
const instructorSchema = new mongoose.Schema(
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
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    qualification: {
      type: String,
      required: [true, 'Qualification is required'],
      trim: true,
    },
    experience: {
      type: Number,
      default: 0,
      min: 0,
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
    },
    profileImage: {
      type: String,
      default: '/avatars/avatar-1.svg',
    },
    // Approval / account status controlled by Admin
    status: {
      type: String,
      enum: ['pending', 'active', 'rejected', 'inactive'],
      default: 'pending',
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      default: 'instructor',
      immutable: true,
    },
  },
  {
    timestamps: true,
    collection: 'instructors',
  }
);

module.exports = mongoose.model('Instructor', instructorSchema);
