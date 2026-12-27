const Notification = require('../models/Notification');

// @desc    Get logged-in instructor's notifications + unread count
// @route   GET /api/notifications/my
// @access  Private (Instructor only)
const getMyNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .populate('course', 'title')
      .sort({ createdAt: -1 })
      .limit(30);

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return res.status(200).json({
      unreadCount,
      notifications: notifications.map((n) => ({ ...n.toObject(), id: n._id })),
    });
  } catch (error) {
    console.error('Get notifications error:', error.message);
    return res.status(500).json({ message: 'Failed to load notifications.' });
  }
};

// @desc    Mark a single notification as read
// @route   PATCH /api/notifications/:id/read
// @access  Private (Instructor only)
const markNotificationRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    return res.status(200).json({ message: 'Marked as read.', notification });
  } catch (error) {
    console.error('Mark notification read error:', error.message);
    return res.status(500).json({ message: 'Failed to update notification.' });
  }
};

// @desc    Mark all notifications as read for the logged-in instructor
// @route   PATCH /api/notifications/read-all
// @access  Private (Instructor only)
const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { isRead: true }
    );

    return res.status(200).json({ message: 'All notifications marked as read.' });
  } catch (error) {
    console.error('Mark all read error:', error.message);
    return res.status(500).json({ message: 'Failed to update notifications.' });
  }
};

module.exports = {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
