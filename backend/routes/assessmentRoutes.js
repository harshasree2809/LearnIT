const express = require('express');
const {
  createAssessment,
  getCourseAssessments,
  getAssessmentById,
  updateAssessment,
  togglePublishAssessment,
  deleteAssessment,
  addManualQuestion,
  generateAIQuestions,
  approveAllPendingQuestions,
} = require('../controllers/assessmentController');
const {
  startOrResumeAttempt,
  saveDraftAnswer,
  submitAttempt,
} = require('../controllers/attemptController');
const {
  protect,
  requireActive,
  authorize,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, requireActive);

router.get('/course/:courseId', getCourseAssessments);
router.post('/', authorize('instructor', 'admin'), createAssessment);
router.get('/:id', authorize('instructor', 'admin'), getAssessmentById);
router.patch('/:id', authorize('instructor', 'admin'), updateAssessment);
router.patch(
  '/:id/publish',
  authorize('instructor', 'admin'),
  togglePublishAssessment
);
router.delete('/:id', authorize('instructor', 'admin'), deleteAssessment);
router.post(
  '/:id/questions/manual',
  authorize('instructor', 'admin'),
  addManualQuestion
);
router.post(
  '/:id/questions/generate-ai',
  authorize('instructor', 'admin'),
  generateAIQuestions
);
router.patch(
  '/:id/questions/approve-all',
  authorize('instructor', 'admin'),
  approveAllPendingQuestions
);

// Student attempt, auto-save, and submit routes
router.post('/:id/start', authorize('student'), startOrResumeAttempt);
router.patch('/:id/answer', authorize('student'), saveDraftAnswer);
router.post('/:id/submit', authorize('student'), submitAttempt);

module.exports = router;
