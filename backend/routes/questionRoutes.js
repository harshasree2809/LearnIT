const express = require('express');
const {
  updateQuestion,
  deleteQuestion,
} = require('../controllers/assessmentController');
const {
  protect,
  requireActive,
  authorize,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, requireActive, authorize('instructor', 'admin'));

router.patch('/:questionId', updateQuestion);
router.delete('/:questionId', deleteQuestion);

module.exports = router;
