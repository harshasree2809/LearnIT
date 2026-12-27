const Course = require('../models/Course');
const Topic = require('../models/Topic');
const Enrollment = require('../models/Enrollment');
const CourseProgress = require('../models/CourseProgress');

// Helper: recalculate real progress % based on published topics in MongoDB
const calculateProgressStats = async (courseId, completedTopicIds) => {
  const publishedTopics = await Topic.find({
    course: courseId,
    status: 'published',
  }).select('_id');

  const validIds = new Set(publishedTopics.map((t) => t._id.toString()));
  const filteredCompleted = completedTopicIds
    .map((id) => id.toString())
    .filter((id) => validIds.has(id));

  const totalTopics = publishedTopics.length;
  const completedCount = filteredCompleted.length;
  const overallPercentage =
    totalTopics === 0 ? 0 : Math.round((completedCount / totalTopics) * 100);

  return {
    completedTopics: filteredCompleted,
    completedCount,
    totalTopics,
    overallPercentage,
    allTopicsCompleted: totalTopics > 0 && completedCount === totalTopics,
  };
};

// @desc    Get logged-in student's progress for a course
// @route   GET /api/courses/:courseId/progress
// @access  Private (Enrolled Student only)
const getCourseProgress = async (req, res) => {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    const enrollment = await Enrollment.findOne({
      student: req.user._id,
      course: course._id,
    });

    if (!enrollment) {
      return res.status(403).json({
        message: 'Please enroll in this course to track progress.',
      });
    }

    const progress = await CourseProgress.findOne({
      student: req.user._id,
      course: course._id,
    });

    const stats = await calculateProgressStats(
      course._id,
      progress ? progress.completedTopics : []
    );

    return res.status(200).json({ progress: stats });
  } catch (error) {
    console.error('Get progress error:', error.message);
    return res.status(500).json({ message: 'Failed to load course progress.' });
  }
};

// @desc    Mark (or unmark) a topic as read/completed
// @route   POST /api/courses/:courseId/topics/:topicId/complete
// @access  Private (Enrolled Student only)
const toggleTopicComplete = async (req, res) => {
  try {
    const { courseId, topicId } = req.params;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    // Backend MUST verify enrollment before updating progress
    const enrollment = await Enrollment.findOne({
      student: req.user._id,
      course: course._id,
    });
    if (!enrollment) {
      return res.status(403).json({
        message: 'You must be enrolled in this course to mark topics as read.',
      });
    }

    const topic = await Topic.findOne({
      _id: topicId,
      course: course._id,
      status: 'published',
    });
    if (!topic) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    let progress = await CourseProgress.findOne({
      student: req.user._id,
      course: course._id,
    });

    if (!progress) {
      progress = new CourseProgress({
        student: req.user._id,
        course: course._id,
        completedTopics: [],
      });
    }

    const alreadyDone = progress.completedTopics.some(
      (id) => id.toString() === topic._id.toString()
    );

    if (alreadyDone) {
      progress.completedTopics = progress.completedTopics.filter(
        (id) => id.toString() !== topic._id.toString()
      );
    } else {
      progress.completedTopics.push(topic._id);
    }

    const stats = await calculateProgressStats(
      course._id,
      progress.completedTopics
    );

    progress.completedTopics = stats.completedTopics;
    progress.overallPercentage = stats.overallPercentage;
    progress.lastAccessedAt = new Date();
    await progress.save();

    return res.status(200).json({
      message: alreadyDone
        ? `"${topic.title}" marked as unread.`
        : `"${topic.title}" marked as completed!`,
      isCompleted: !alreadyDone,
      progress: stats,
    });
  } catch (error) {
    console.error('Toggle topic complete error:', error.message);
    return res.status(500).json({ message: 'Failed to update topic progress.' });
  }
};

module.exports = {
  getCourseProgress,
  toggleTopicComplete,
};
