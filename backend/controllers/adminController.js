const Instructor = require('../models/Instructor');
const Student = require('../models/Student');
const Course = require('../models/Course');
const Material = require('../models/Material');
const Enrollment = require('../models/Enrollment');
const { formatUser } = require('./authController');

// @desc    Platform overview statistics for Admin dashboard
// @route   GET /api/admin/stats
// @access  Private (Admin only)
const getAdminStats = async (req, res) => {
  try {
    const [
      totalStudents,
      totalInstructors,
      pendingInstructors,
      totalCourses,
      publishedCourses,
      draftCourses,
    ] = await Promise.all([
      Student.countDocuments(),
      Instructor.countDocuments(),
      Instructor.countDocuments({ status: 'pending' }),
      Course.countDocuments(),
      Course.countDocuments({ status: 'published' }),
      Course.countDocuments({ status: 'draft' }),
    ]);

    return res.status(200).json({
      stats: {
        totalStudents,
        totalInstructors,
        pendingInstructors,
        totalCourses,
        publishedCourses,
        draftCourses,
      },
    });
  } catch (error) {
    console.error('Admin stats error:', error.message);
    return res.status(500).json({ message: 'Failed to load statistics.' });
  }
};

// @desc    List all instructors (optional ?status=pending|active|rejected|inactive)
// @route   GET /api/admin/instructors
// @access  Private (Admin only)
const getAllInstructors = async (req, res) => {
  try {
    const filter = {};
    if (
      req.query.status &&
      ['pending', 'active', 'rejected', 'inactive'].includes(req.query.status)
    ) {
      filter.status = req.query.status;
    }

    const instructors = await Instructor.find(filter)
      .select('-password')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      count: instructors.length,
      instructors: instructors.map(formatUser),
    });
  } catch (error) {
    console.error('Get instructors error:', error.message);
    return res.status(500).json({ message: 'Failed to load instructors.' });
  }
};

// @desc    Approve or reject a pending instructor registration
// @route   PATCH /api/admin/instructors/:id/approve
// @access  Private (Admin only)
const reviewInstructor = async (req, res) => {
  try {
    const { action, rejectionReason } = req.body;

    if (!['approve', 'reject'].includes(action)) {
      return res
        .status(400)
        .json({ message: 'Action must be "approve" or "reject".' });
    }

    const instructor = await Instructor.findById(req.params.id);
    if (!instructor) {
      return res.status(404).json({ message: 'Instructor not found.' });
    }

    instructor.status = action === 'approve' ? 'active' : 'rejected';
    instructor.rejectionReason =
      action === 'reject' && rejectionReason ? rejectionReason.trim() : '';

    await instructor.save();

    return res.status(200).json({
      message:
        action === 'approve'
          ? 'Instructor approved and activated.'
          : 'Instructor registration rejected.',
      instructor: formatUser(instructor),
    });
  } catch (error) {
    console.error('Review instructor error:', error.message);
    return res.status(500).json({ message: 'Failed to update instructor.' });
  }
};

// @desc    Activate or deactivate an instructor
// @route   PATCH /api/admin/instructors/:id/status
// @access  Private (Admin only)
const toggleInstructorStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!['active', 'inactive'].includes(status)) {
      return res
        .status(400)
        .json({ message: 'Status must be "active" or "inactive".' });
    }

    const instructor = await Instructor.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).select('-password');

    if (!instructor) {
      return res.status(404).json({ message: 'Instructor not found.' });
    }

    return res.status(200).json({
      message: `Instructor marked as ${status}.`,
      instructor: formatUser(instructor),
    });
  } catch (error) {
    console.error('Toggle instructor status error:', error.message);
    return res.status(500).json({ message: 'Failed to update status.' });
  }
};

// @desc    List all students
// @route   GET /api/admin/students
// @access  Private (Admin only)
const getAllStudents = async (req, res) => {
  try {
    const students = await Student.find()
      .select('-password')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      count: students.length,
      students: students.map(formatUser),
    });
  } catch (error) {
    console.error('Get students error:', error.message);
    return res.status(500).json({ message: 'Failed to load students.' });
  }
};

// @desc    Activate or deactivate a student
// @route   PATCH /api/admin/students/:id/status
// @access  Private (Admin only)
const toggleStudentStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!['active', 'inactive'].includes(status)) {
      return res
        .status(400)
        .json({ message: 'Status must be "active" or "inactive".' });
    }

    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).select('-password');

    if (!student) {
      return res.status(404).json({ message: 'Student not found.' });
    }

    return res.status(200).json({
      message: `Student marked as ${status}.`,
      student: formatUser(student),
    });
  } catch (error) {
    console.error('Toggle student status error:', error.message);
    return res.status(500).json({ message: 'Failed to update status.' });
  }
};

// @desc    View all courses across the platform with instructor info & enrolled counts
// @route   GET /api/admin/courses
// @access  Private (Admin only)
const getAllCoursesAdmin = async (req, res) => {
  try {
    const courses = await Course.find()
      .populate('instructor', 'name email department profileImage')
      .sort({ createdAt: -1 });

    const coursesWithCounts = await Promise.all(
      courses.map(async (course) => {
        const [enrolledCount, materialCount] = await Promise.all([
          Enrollment.countDocuments({ course: course._id }),
          Material.countDocuments({ course: course._id }),
        ]);
        return {
          ...course.toObject(),
          id: course._id,
          enrolledCount,
          materialCount,
        };
      })
    );

    return res.status(200).json({
      count: coursesWithCounts.length,
      courses: coursesWithCounts,
    });
  } catch (error) {
    console.error('Admin get courses error:', error.message);
    return res.status(500).json({ message: 'Failed to load courses.' });
  }
};

module.exports = {
  getAdminStats,
  getAllInstructors,
  reviewInstructor,
  toggleInstructorStatus,
  getAllStudents,
  toggleStudentStatus,
  getAllCoursesAdmin,
};
