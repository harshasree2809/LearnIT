const Course = require('../models/Course');
const Topic = require('../models/Topic');
const Material = require('../models/Material');

// Helper: verify instructor owns the course (Admin is also allowed)
const canManageCourse = (user, course) => {
  if (user.role === 'admin') return true;
  if (
    user.role === 'instructor' &&
    course.instructor &&
    course.instructor.toString() === user._id.toString()
  ) {
    return true;
  }
  return false;
};

// Helper: keep topic order numbers clean (1, 2, 3...) after delete
const reindexTopics = async (courseId) => {
  const topics = await Topic.find({ course: courseId }).sort({ order: 1, createdAt: 1 });
  for (let index = 0; index < topics.length; index += 1) {
    if (topics[index].order !== index + 1) {
      topics[index].order = index + 1;
      await topics[index].save();
    }
  }
};

// @desc    Add a new topic/module to a course
// @route   POST /api/courses/:courseId/topics
// @access  Private (Course Owner Instructor or Admin)
const createTopic = async (req, res) => {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only add topics to your own courses.',
      });
    }

    const { title, description, estimatedTime, status } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Topic title is required.' });
    }

    const existingCount = await Topic.countDocuments({ course: course._id });

    const topic = await Topic.create({
      course: course._id,
      title: title.trim(),
      description: description ? description.trim() : '',
      order: existingCount + 1,
      estimatedTime: estimatedTime ? estimatedTime.trim() : '15 mins',
      status: status && ['draft', 'published'].includes(status) ? status : 'published',
    });

    return res.status(201).json({
      message: 'Topic added successfully.',
      topic: { ...topic.toObject(), id: topic._id },
    });
  } catch (error) {
    console.error('Create topic error:', error.message);
    return res.status(500).json({ message: 'Failed to create topic.' });
  }
};

// @desc    Get ordered topics for a course
// @route   GET /api/courses/:courseId/topics
// @access  Private (Owner Instructor, Admin, or Student viewing published course)
const getTopics = async (req, res) => {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    const isManager = canManageCourse(req.user, course);

    if (course.status === 'draft' && !isManager) {
      return res.status(403).json({
        message: 'This course is not published yet.',
      });
    }

    const filter = { course: course._id };
    if (!isManager) {
      filter.status = 'published';
    }

    const topics = await Topic.find(filter).sort({ order: 1, createdAt: 1 });

    return res.status(200).json({
      count: topics.length,
      topics: topics.map((t) => ({ ...t.toObject(), id: t._id })),
    });
  } catch (error) {
    console.error('Get topics error:', error.message);
    return res.status(500).json({ message: 'Failed to load topics.' });
  }
};

// @desc    Update a topic
// @route   PATCH /api/courses/:courseId/topics/:topicId
// @access  Private (Course Owner Instructor or Admin)
const updateTopic = async (req, res) => {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only edit topics in your own courses.',
      });
    }

    const topic = await Topic.findOne({
      _id: req.params.topicId,
      course: course._id,
    });
    if (!topic) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    const { title, description, estimatedTime, status } = req.body;
    if (title !== undefined && title.trim()) topic.title = title.trim();
    if (description !== undefined) topic.description = description.trim();
    if (estimatedTime !== undefined) topic.estimatedTime = estimatedTime.trim();
    if (status && ['draft', 'published'].includes(status)) topic.status = status;

    await topic.save();

    return res.status(200).json({
      message: 'Topic updated successfully.',
      topic: { ...topic.toObject(), id: topic._id },
    });
  } catch (error) {
    console.error('Update topic error:', error.message);
    return res.status(500).json({ message: 'Failed to update topic.' });
  }
};

// @desc    Move a topic up or down in sequence
// @route   PATCH /api/courses/:courseId/topics/:topicId/move
// @access  Private (Course Owner Instructor or Admin)
const moveTopic = async (req, res) => {
  try {
    const { direction } = req.body;
    if (!['up', 'down'].includes(direction)) {
      return res
        .status(400)
        .json({ message: 'Direction must be "up" or "down".' });
    }

    const course = await Course.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only reorder topics in your own courses.',
      });
    }

    const topics = await Topic.find({ course: course._id }).sort({
      order: 1,
      createdAt: 1,
    });

    const currentIndex = topics.findIndex(
      (t) => t._id.toString() === req.params.topicId
    );
    if (currentIndex === -1) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= topics.length) {
      return res.status(200).json({
        message: 'Topic is already at the boundary.',
        topics: topics.map((t) => ({ ...t.toObject(), id: t._id })),
      });
    }

    // Swap order numbers between current topic and neighbor topic
    const tempOrder = topics[currentIndex].order;
    topics[currentIndex].order = topics[targetIndex].order;
    topics[targetIndex].order = tempOrder;

    await Promise.all([topics[currentIndex].save(), topics[targetIndex].save()]);

    const updated = await Topic.find({ course: course._id }).sort({
      order: 1,
      createdAt: 1,
    });

    return res.status(200).json({
      message: 'Topic order updated.',
      topics: updated.map((t) => ({ ...t.toObject(), id: t._id })),
    });
  } catch (error) {
    console.error('Move topic error:', error.message);
    return res.status(500).json({ message: 'Failed to reorder topics.' });
  }
};

// @desc    Delete a topic and re-number remaining topics
// @route   DELETE /api/courses/:courseId/topics/:topicId
// @access  Private (Course Owner Instructor or Admin)
const deleteTopic = async (req, res) => {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only delete topics from your own courses.',
      });
    }

    const deleted = await Topic.findOneAndDelete({
      _id: req.params.topicId,
      course: course._id,
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    await Promise.all([
      Material.deleteMany({ topicRef: deleted._id }),
      reindexTopics(course._id),
    ]);

    return res.status(200).json({ message: 'Topic deleted successfully.' });
  } catch (error) {
    console.error('Delete topic error:', error.message);
    return res.status(500).json({ message: 'Failed to delete topic.' });
  }
};

module.exports = {
  createTopic,
  getTopics,
  updateTopic,
  moveTopic,
  deleteTopic,
};
