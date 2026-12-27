const mongoose = require('mongoose');

// Stores the graded result of a student's assessment submission
const resultSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    assessment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assessment',
      required: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    score: {
      type: Number,
      required: true,
    },
    totalQuestions: {
      type: Number,
      required: true,
    },
    correctCount: {
      type: Number,
      required: true,
    },
    wrongCount: {
      type: Number,
      required: true,
    },
    percentage: {
      type: Number,
      required: true,
    },
    passed: {
      type: Boolean,
      required: true,
    },
    attemptNumber: {
      type: Number,
      default: 1,
    },
    topicPerformance: [
      {
        topic: { type: String, required: true },
        topicRef: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Topic',
          default: null,
        },
        correct: { type: Number, required: true },
        total: { type: Number, required: true },
        percentage: { type: Number, required: true },
      },
    ],
    answers: [
      {
        questionId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Question',
        },
        question: { type: String },
        options: { type: [String] },
        selectedOption: { type: Number, default: null },
        correctAnswer: { type: Number },
        isCorrect: { type: Boolean },
        topic: { type: String },
      },
    ],
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'results',
  }
);

// Prevent duplicate results for the same student & assessment
resultSchema.index({ student: 1, assessment: 1 }, { unique: true });

module.exports = mongoose.model('Result', resultSchema);
