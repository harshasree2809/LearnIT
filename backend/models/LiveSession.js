const mongoose = require('mongoose');

// Open Live Session posted by an approved Instructor — visible to ALL students
// (not tied to a specific course; instructors share YouTube Live / Meet / Zoom links).
const liveSessionSchema = new mongoose.Schema(
  {
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Instructor',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Session title is required'],
      trim: true,
    },
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    scheduledAt: {
      type: Date,
      required: [true, 'Date and time are required'],
    },
    durationMinutes: {
      type: Number,
      required: true,
      default: 45,
      min: [5, 'Duration must be at least 5 minutes'],
    },
    platform: {
      type: String,
      enum: ['YouTube Live', 'Google Meet', 'Zoom', 'Other'],
      default: 'YouTube Live',
    },
    meetingUrl: {
      type: String,
      required: [true, 'Live call or stream link is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'ended'],
      default: 'upcoming',
    },
  },
  {
    timestamps: true,
    collection: 'live_sessions',
  }
);

module.exports = mongoose.model('LiveSession', liveSessionSchema);
