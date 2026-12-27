const express = require('express');
const {
  getStudentAnalytics,
  getCourseAnalytics,
} = require('../controllers/analyticsController');
const {
  protect,
  requireActive,
  authorize,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, requireActive);

router.get('/student', authorize('student'), getStudentAnalytics);
router.get('/course/:courseId', authorize('instructor', 'admin'), getCourseAnalytics);

module.exports = router;
