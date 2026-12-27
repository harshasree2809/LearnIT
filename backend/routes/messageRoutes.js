const express = require('express');
const {
  getContacts,
  getMessages,
  sendMessage,
} = require('../controllers/messageController');
const {
  protect,
  requireActive,
  authorize,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, requireActive, authorize('admin', 'instructor', 'student'));

router.get('/contacts', getContacts);
router.get('/', getMessages);
router.post('/', sendMessage);

module.exports = router;
