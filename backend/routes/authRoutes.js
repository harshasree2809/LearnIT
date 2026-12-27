const express = require('express');
const {
  registerInstructor,
  registerStudent,
  loginUser,
  getMe,
  updateMyProfile,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

const router = express.Router();

// NO Admin registration route — Admin is added manually in MongoDB
router.post(
  '/instructor/register',
  upload.single('profileImage'),
  registerInstructor
);
router.post('/student/register', registerStudent);

router.post('/login', loginUser);
router.get('/me', protect, getMe);
router.put('/profile', protect, upload.single('profileImage'), updateMyProfile);

module.exports = router;
