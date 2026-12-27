const express = require('express');
const {
  getAllLiveSessions,
  createLiveSession,
  updateLiveSession,
  deleteLiveSession,
} = require('../controllers/liveSessionController');
const {
  protect,
  requireActive,
  authorize,
} = require('../middleware/authMiddleware');

const router = express.Router();

// All active logged-in users (students, instructors, admin) can view live sessions
router.use(protect, requireActive);

router.get('/', getAllLiveSessions);
router.post('/', authorize('instructor'), createLiveSession);
router.patch('/:id', authorize('instructor', 'admin'), updateLiveSession);
router.delete('/:id', authorize('instructor', 'admin'), deleteLiveSession);

module.exports = router;
