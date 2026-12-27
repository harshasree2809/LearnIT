const mongoose = require('mongoose');

// Learning materials belonging to a Course (and optionally a specific Topic)
const materialSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Material title is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    // Topic name (kept for readability & backward compatibility with older materials)
    topic: {
      type: String,
      trim: true,
      default: 'General',
    },
    // Link to the Topic document in MongoDB
    topicRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topic',
      default: null,
    },
    type: {
      type: String,
      enum: ['pdf', 'video', 'link', 'text'],
      default: 'link',
    },
    // URL for pdf / video / link materials
    contentUrl: {
      type: String,
      trim: true,
      default: '',
    },
    // Written explanation for "text" materials
    contentText: {
      type: String,
      trim: true,
      default: '',
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Instructor',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'materials',
  }
);

module.exports = mongoose.model('Material', materialSchema);
