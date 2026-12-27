const mongoose = require('mongoose');

// Each Topic belongs to a specific Course (separate collection for clean relationships)
// Final Assessment is NOT a topic — it will live in its own Assessment model later.
const topicSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Topic title is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    order: {
      type: Number,
      required: true,
      min: 1,
    },
    estimatedTime: {
      type: String,
      trim: true,
      default: '15 mins',
    },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'published',
    },
  },
  {
    timestamps: true,
    collection: 'topics',
  }
);

module.exports = mongoose.model('Topic', topicSchema);
