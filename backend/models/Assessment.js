const mongoose = require('mongoose');

// Assessment can be either a Topic Quiz (topic != null) or a Final Assessment (topic == null)
const assessmentSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    // null for Final Assessment; ObjectId for a Topic Quiz
    topic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topic',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Assessment title is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: ['topic', 'final'],
      required: true,
    },
    durationMinutes: {
      type: Number,
      required: true,
      default: 15,
      min: [1, 'Duration must be at least 1 minute'],
    },
    passingMarks: {
      type: Number,
      required: true,
      default: 50,
      min: 0,
      max: 100,
    },
    published: {
      type: Boolean,
      default: false,
    },
    resultReleased: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Instructor',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'assessments',
  }
);

module.exports = mongoose.model('Assessment', assessmentSchema);
