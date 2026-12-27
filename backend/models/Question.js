const mongoose = require('mongoose');

// Each MCQ question belongs to an Assessment.
// Manual questions start as "approved". AI-generated questions ALWAYS start as "pending".
const questionSchema = new mongoose.Schema(
  {
    assessment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assessment',
      required: true,
    },
    question: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
    },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4,
        message: 'Exactly 4 options (A, B, C, D) are required.',
      },
    },
    // Index of correct option: 0 = A, 1 = B, 2 = C, 3 = D
    correctAnswer: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
    },
    topic: {
      type: String,
      trim: true,
      default: 'General',
    },
    topicRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topic',
      default: null,
    },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Medium',
    },
    source: {
      type: String,
      enum: ['AI', 'manual'],
      default: 'manual',
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
    collection: 'questions',
  }
);

module.exports = mongoose.model('Question', questionSchema);
