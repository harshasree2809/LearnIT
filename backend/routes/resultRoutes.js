const express = require('express');
const {
  getResultByAssessment,
  getMyResults,
  getMyRecommendations,
} = require('../controllers/attemptController');
const {
  protect,
  requireActive,
  authorize,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, requireActive, authorize('student'));

router.get('/my', getMyResults);
router.get('/recommendations/my', getMyRecommendations);
router.get('/assessment/:assessmentId', getResultByAssessment);

module.exports = router;
