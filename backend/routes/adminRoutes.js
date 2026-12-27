const express = require('express');
const {
  getAdminStats,
  getAllInstructors,
  reviewInstructor,
  toggleInstructorStatus,
  getAllStudents,
  toggleStudentStatus,
  getAllCoursesAdmin,
} = require('../controllers/adminController');
const { protect, requireActive, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Every route below requires a logged-in, active Admin
router.use(protect, requireActive, authorize('admin'));

router.get('/stats', getAdminStats);

router.get('/instructors', getAllInstructors);
router.patch('/instructors/:id/approve', reviewInstructor);
router.patch('/instructors/:id/status', toggleInstructorStatus);

router.get('/students', getAllStudents);
router.patch('/students/:id/status', toggleStudentStatus);

router.get('/courses', getAllCoursesAdmin);

module.exports = router;
