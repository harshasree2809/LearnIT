const express = require('express');
const {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} = require('../controllers/notificationController');
const {
  protect,
  requireActive,
  authorize,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, requireActive, authorize('instructor'));

router.get('/my', getMyNotifications);
router.patch('/read-all', markAllNotificationsRead);
router.patch('/:id/read', markNotificationRead);

module.exports = router;
