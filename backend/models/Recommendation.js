const mongoose = require('mongoose');

// Generated strictly by backend business rule: topicPercentage < 50
const recommendationSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    result: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Result',
      required: true,
    },
    topic: {
      type: String,
      required: true,
      trim: true,
    },
    topicRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topic',
      default: null,
    },
    percentage: {
      type: Number,
      required: true,
    },
    tier: {
      type: String,
      enum: ['needs_review', 'improve', 'mastered'],
      default: 'needs_review',
    },
    message: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'recommendations',
  }
);

module.exports = mongoose.model('Recommendation', recommendationSchema);
