const express = require('express');
const {
  createCourse,
  getMyCourses,
  getPublishedCourses,
  getActiveInstructors,
  getRankedInstructors,
  getCourseById,
  updateCourse,
  deleteCourse,
  enrollInCourse,
  getMyEnrolledCourses,
  addMaterial,
  getCourseMaterials,
  deleteMaterial,
  getEnrolledStudents,
} = require('../controllers/courseController');
const { protect, requireActive, authorize } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const topicRoutes = require('./topicRoutes');
const {
  getCourseProgress,
  toggleTopicComplete,
} = require('../controllers/progressController');

const router = express.Router();

// Public list of active approved instructors (and ranked leaderboard with published courses)
router.get('/instructors/active', getActiveInstructors);
router.get('/instructors/ranked', getRankedInstructors);

// All routes below require a logged-in AND active (approved) account
router.use(protect, requireActive);

// Student browsing & enrollments
router.get('/published', getPublishedCourses);
router.get('/enrolled/my', authorize('student'), getMyEnrolledCourses);

// Instructor course management
router.get('/my', authorize('instructor'), getMyCourses);
router.post(
  '/',
  authorize('instructor'),
  upload.single('image'),
  createCourse
);

// Single course details, update, delete
router.get('/:id', getCourseById);
router.patch('/:id', authorize('instructor', 'admin'), updateCourse);
router.delete('/:id', authorize('instructor', 'admin'), deleteCourse);

// Enrollment
router.post('/:id/enroll', authorize('student'), enrollInCourse);
router.get('/:id/students', authorize('instructor', 'admin'), getEnrolledStudents);

// Nested topic routes: /api/courses/:courseId/topics
router.use('/:courseId/topics', topicRoutes);

// Student learning progress & "Mark as Read" routes
router.get('/:courseId/progress', authorize('student'), getCourseProgress);
router.post(
  '/:courseId/topics/:topicId/complete',
  authorize('student'),
  toggleTopicComplete
);

// Course learning materials (enrollment verified in controller)
router.get('/:id/materials', getCourseMaterials);
router.post(
  '/:id/materials',
  authorize('instructor', 'admin'),
  addMaterial
);
router.delete(
  '/:id/materials/:materialId',
  authorize('instructor', 'admin'),
  deleteMaterial
);

module.exports = router;
