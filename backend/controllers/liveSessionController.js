const LiveSession = require('../models/LiveSession');

// @desc    Get all live sessions (visible to ALL students, instructors & admins)
// @route   GET /api/live-sessions
// @access  Private (All active logged-in users)
const getAllLiveSessions = async (req, res) => {
  try {
    const sessions = await LiveSession.find()
      .populate('instructor', 'name department qualification profileImage')
      .sort({ scheduledAt: 1 });

    // Sort "live" first, then "upcoming", then "ended"
    const priority = { live: 0, upcoming: 1, ended: 2 };
    const sorted = sessions
      .map((s) => ({
        ...s.toObject(),
        id: s._id,
        canManage:
          req.user.role === 'admin' ||
          (req.user.role === 'instructor' &&
            s.instructor &&
            s.instructor._id.toString() === req.user._id.toString()),
      }))
      .sort((a, b) => (priority[a.status] ?? 3) - (priority[b.status] ?? 3));

    return res.status(200).json({ sessions: sorted });
  } catch (error) {
    console.error('Get live sessions error:', error.message);
    return res.status(500).json({ message: 'Failed to load live sessions.' });
  }
};

// @desc    Create a new open live session (visible to all students)
// @route   POST /api/live-sessions
// @access  Private (Active Instructor only)
const createLiveSession = async (req, res) => {
  try {
    const {
      title,
      topic,
      description,
      scheduledAt,
      durationMinutes,
      platform,
      meetingUrl,
    } = req.body;

    if (!title || !topic || !scheduledAt || !meetingUrl) {
      return res.status(400).json({
        message: 'Title, topic, date/time, and live link are required.',
      });
    }

    const session = await LiveSession.create({
      instructor: req.user._id,
      title: title.trim(),
      topic: topic.trim(),
      description: description ? description.trim() : '',
      scheduledAt: new Date(scheduledAt),
      durationMinutes: Math.max(5, Number(durationMinutes) || 45),
      platform: ['YouTube Live', 'Google Meet', 'Zoom', 'Other'].includes(
        platform
      )
        ? platform
        : 'YouTube Live',
      meetingUrl: meetingUrl.trim(),
      status: 'upcoming',
    });

    return res.status(201).json({
      message: 'Live session scheduled! All students can now see it.',
      session: { ...session.toObject(), id: session._id },
    });
  } catch (error) {
    console.error('Create live session error:', error.message);
    return res.status(500).json({ message: 'Failed to schedule live session.' });
  }
};

// @desc    Update live session details or status (upcoming / live / ended)
// @route   PATCH /api/live-sessions/:id
// @access  Private (Owner Instructor or Admin)
const updateLiveSession = async (req, res) => {
  try {
    const session = await LiveSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Live session not found.' });
    }

    const isOwner =
      req.user.role === 'instructor' &&
      session.instructor.toString() === req.user._id.toString();

    if (req.user.role !== 'admin' && !isOwner) {
      return res.status(403).json({
        message: 'You can only manage your own live sessions.',
      });
    }

    const { status, title, topic, description, scheduledAt, durationMinutes, meetingUrl, platform } =
      req.body;

    if (title !== undefined && title.trim()) session.title = title.trim();
    if (topic !== undefined && topic.trim()) session.topic = topic.trim();
    if (description !== undefined) session.description = description.trim();
    if (scheduledAt) session.scheduledAt = new Date(scheduledAt);
    if (durationMinutes !== undefined) {
      session.durationMinutes = Math.max(5, Number(durationMinutes) || 45);
    }
    if (meetingUrl !== undefined && meetingUrl.trim()) {
      session.meetingUrl = meetingUrl.trim();
    }
    if (
      platform &&
      ['YouTube Live', 'Google Meet', 'Zoom', 'Other'].includes(platform)
    ) {
      session.platform = platform;
    }
    if (status && ['upcoming', 'live', 'ended'].includes(status)) {
      session.status = status;
    }

    await session.save();

    return res.status(200).json({
      message: 'Live session updated.',
      session: { ...session.toObject(), id: session._id },
    });
  } catch (error) {
    console.error('Update live session error:', error.message);
    return res.status(500).json({ message: 'Failed to update live session.' });
  }
};

// @desc    Delete a live session
// @route   DELETE /api/live-sessions/:id
// @access  Private (Owner Instructor or Admin)
const deleteLiveSession = async (req, res) => {
  try {
    const session = await LiveSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Live session not found.' });
    }

    const isOwner =
      req.user.role === 'instructor' &&
      session.instructor.toString() === req.user._id.toString();

    if (req.user.role !== 'admin' && !isOwner) {
      return res.status(403).json({
        message: 'You can only delete your own live sessions.',
      });
    }

    await session.deleteOne();
    return res.status(200).json({ message: 'Live session deleted.' });
  } catch (error) {
    console.error('Delete live session error:', error.message);
    return res.status(500).json({ message: 'Failed to delete live session.' });
  }
};

module.exports = {
  getAllLiveSessions,
  createLiveSession,
  updateLiveSession,
  deleteLiveSession,
};
