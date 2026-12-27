const mongoose = require('mongoose');

// Simple messaging model supporting:
// - "all"    : Instructor broadcast visible to ALL students
// - "course" : Message visible to instructor + students enrolled in that course
// - "direct" : 1-to-1 private chat between one Instructor and one Student
const messageSchema = new mongoose.Schema(
  {
    scope: {
      type: String,
      enum: ['all', 'course', 'direct'],
      required: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null,
    },
    // For "direct" messages, identifies the exact 1-to-1 pair
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Instructor',
      default: null,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      default: null,
    },
    // Supports direct 1-to-1 chats involving Admin as well as Instructor <-> Student
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    senderName: {
      type: String,
      required: true,
      trim: true,
    },
    senderRole: {
      type: String,
      enum: ['admin', 'instructor', 'student'],
      required: true,
    },
    text: {
      type: String,
      required: [true, 'Message text cannot be empty'],
      trim: true,
      maxlength: [1000, 'Message must be under 1000 characters'],
    },
  },
  {
    timestamps: true,
    collection: 'messages',
  }
);

module.exports = mongoose.model('Message', messageSchema);
