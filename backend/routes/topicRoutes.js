const express = require('express');
const {
  createTopic,
  getTopics,
  updateTopic,
  moveTopic,
  deleteTopic,
} = require('../controllers/topicController');
const { authorize } = require('../middleware/authMiddleware');

// mergeParams: true lets this router read :courseId from /api/courses/:courseId/topics
const router = express.Router({ mergeParams: true });

router.get('/', getTopics);
router.post('/', authorize('instructor', 'admin'), createTopic);
router.patch('/:topicId', authorize('instructor', 'admin'), updateTopic);
router.patch('/:topicId/move', authorize('instructor', 'admin'), moveTopic);
router.delete('/:topicId', authorize('instructor', 'admin'), deleteTopic);

module.exports = router;
