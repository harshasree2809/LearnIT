const mongoose = require('mongoose');

// Stores a student's active or submitted assessment attempt.
// startedAt & expiresAt live in MongoDB so the countdown timer survives browser refresh!
const assessmentAttemptSchema = new mongoose.Schema(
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
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'expired'],
      default: 'in_progress',
    },
    attemptNumber: {
      type: Number,
      default: 1,
    },
    nextRetryAt: {
      type: Date,
      default: null,
    },
    answers: [
      {
        questionId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Question',
          required: true,
        },
        selectedOption: {
          type: Number,
          min: 0,
          max: 3,
          required: true,
        },
      },
    ],
  },
  {
    timestamps: true,
    collection: 'assessment_attempts',
  }
);

// One attempt per student per assessment (blocks duplicates at the DB level)
assessmentAttemptSchema.index({ student: 1, assessment: 1 }, { unique: true });

module.exports = mongoose.model('AssessmentAttempt', assessmentAttemptSchema);
