const Course = require('../models/Course');
const Topic = require('../models/Topic');
const Material = require('../models/Material');
const Enrollment = require('../models/Enrollment');
const CourseProgress = require('../models/CourseProgress');
const Assessment = require('../models/Assessment');
const Question = require('../models/Question');
const Result = require('../models/Result');
const Notification = require('../models/Notification');
const Instructor = require('../models/Instructor');
const {
  isCloudinaryConfigured,
  uploadImageBuffer,
} = require('../config/cloudinary');

// Helper: parse comma-separated topics into a clean array
const parseTopics = (topics) => {
  if (Array.isArray(topics)) {
    return topics.map((t) => t.trim()).filter(Boolean);
  }
  if (typeof topics === 'string') {
    return topics
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
};

// Helper: verify instructor owns the course (Admin is also allowed)
const canManageCourse = (user, course) => {
  if (user.role === 'admin') return true;
  if (
    user.role === 'instructor' &&
    course.instructor &&
    course.instructor.toString() === user._id.toString()
  ) {
    return true;
  }
  return false;
};

// @desc    Create a new course (starts as "draft")
// @route   POST /api/courses
// @access  Private (Instructor only)
const createCourse = async (req, res) => {
  try {
    const { title, description, category, level, topics, imageUrl } = req.body;

    if (!title || !description || !category) {
      return res.status(400).json({
        message: 'Title, description, and category are required.',
      });
    }

    const allowedLevels = ['Beginner', 'Intermediate', 'Advanced'];
    const courseLevel = allowedLevels.includes(level) ? level : 'Beginner';

    let image = imageUrl ? imageUrl.trim() : '';

    if (req.file) {
      if (!isCloudinaryConfigured()) {
        return res.status(400).json({
          message:
            'Cloudinary API Secret is not set yet in backend/.env. Use an image URL or add CLOUDINARY_API_SECRET.',
        });
      }
      const uploadResult = await uploadImageBuffer(
        req.file.buffer,
        'learntrack_ai/courses'
      );
      image = uploadResult.secure_url;
    }

    // Store the Instructor's MongoDB ObjectId (not just name)
    const course = await Course.create({
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      level: courseLevel,
      topics: parseTopics(topics),
      image,
      instructor: req.user._id,
      status: 'draft',
    });

    return res.status(201).json({
      message: 'Course created as draft.',
      course,
    });
  } catch (error) {
    console.error('Create course error:', error.message);
    return res.status(500).json({ message: 'Failed to create course.' });
  }
};

// @desc    Get all courses created by the logged-in instructor
// @route   GET /api/courses/my
// @access  Private (Instructor only)
const getMyCourses = async (req, res) => {
  try {
    const courses = await Course.find({ instructor: req.user._id }).sort({
      createdAt: -1,
    });

    const coursesWithStats = await Promise.all(
      courses.map(async (course) => {
        const [enrolledCount, materialCount, topicCount] = await Promise.all([
          Enrollment.countDocuments({ course: course._id }),
          Material.countDocuments({ course: course._id }),
          Topic.countDocuments({ course: course._id }),
        ]);
        return {
          ...course.toObject(),
          id: course._id,
          enrolledCount,
          materialCount,
          topicCount,
        };
      })
    );

    return res.status(200).json({ courses: coursesWithStats });
  } catch (error) {
    console.error('Get my courses error:', error.message);
    return res.status(500).json({ message: 'Failed to load your courses.' });
  }
};

// @desc    Get all published courses (visible to students)
// @route   GET /api/courses/published
// @access  Public / Student
const getPublishedCourses = async (req, res) => {
  try {
    const filter = { status: 'published' };

    // Optional search & filter query params (Step 7)
    if (req.query.search && req.query.search.trim()) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [
        { title: regex },
        { description: regex },
        { category: regex },
      ];
    }
    if (req.query.category && req.query.category.trim()) {
      filter.category = new RegExp(`^${req.query.category.trim()}$`, 'i');
    }
    if (
      req.query.level &&
      ['Beginner', 'Intermediate', 'Advanced'].includes(req.query.level)
    ) {
      if (req.query.level === 'Beginner') {
        filter.$and = [
          {
            $or: [{ level: 'Beginner' }, { level: { $exists: false } }],
          },
        ];
      } else {
        filter.level = req.query.level;
      }
    }

    const courses = await Course.find(filter)
      .populate('instructor', 'name department qualification profileImage')
      .sort({ createdAt: -1 });

    // If a student is logged in, mark which courses they already enrolled in
    let enrolledSet = new Set();
    if (req.user && req.user.role === 'student') {
      const enrollments = await Enrollment.find({
        student: req.user._id,
      }).select('course');
      enrolledSet = new Set(enrollments.map((e) => e.course.toString()));
    }

    const result = await Promise.all(
      courses.map(async (course) => {
        const [enrolledCount, materialCount, topicCount] = await Promise.all([
          Enrollment.countDocuments({ course: course._id }),
          Material.countDocuments({ course: course._id }),
          Topic.countDocuments({ course: course._id, status: 'published' }),
        ]);
        return {
          ...course.toObject(),
          id: course._id,
          enrolledCount,
          materialCount,
          topicCount,
          isEnrolled: enrolledSet.has(course._id.toString()),
        };
      })
    );

    return res.status(200).json({ courses: result });
  } catch (error) {
    console.error('Get published courses error:', error.message);
    return res.status(500).json({ message: 'Failed to load courses.' });
  }
};

// @desc    Get active approved instructors (for Student directory)
// @route   GET /api/courses/instructors/active
// @access  Public / Student
const getActiveInstructors = async (req, res) => {
  try {
    const instructors = await Instructor.find({ status: 'active' })
      .select('name department qualification experience specialization profileImage')
      .sort({ name: 1 });

    return res.status(200).json({
      count: instructors.length,
      instructors: instructors.map((inst) => ({
        id: inst._id,
        ...inst.toObject(),
      })),
    });
  } catch (error) {
    console.error('Get active instructors error:', error.message);
    return res.status(500).json({ message: 'Failed to load instructors.' });
  }
};

// @desc    Get single course details
// @route   GET /api/courses/:id
// @access  Private (Admin, owner Instructor, or Student viewing published course)
const getCourseById = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id).populate(
      'instructor',
      'name email department qualification experience specialization profileImage'
    );

    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    const isOwner =
      req.user.role === 'instructor' &&
      course.instructor &&
      course.instructor._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (course.status === 'draft' && !isOwner && !isAdmin) {
      return res
        .status(403)
        .json({ message: 'This course is not published yet.' });
    }

    let isEnrolled = false;
    if (req.user.role === 'student') {
      const enrollment = await Enrollment.findOne({
        student: req.user._id,
        course: course._id,
      });
      isEnrolled = Boolean(enrollment);
    }

    const enrolledCount = await Enrollment.countDocuments({ course: course._id });

    return res.status(200).json({
      course: {
        ...course.toObject(),
        id: course._id,
        enrolledCount,
        isEnrolled,
        canManage: isOwner || isAdmin,
      },
    });
  } catch (error) {
    console.error('Get course error:', error.message);
    return res.status(500).json({ message: 'Failed to load course details.' });
  }
};

// @desc    Update course details or toggle draft/published status
// @route   PATCH /api/courses/:id
// @access  Private (Course Owner Instructor or Admin)
const updateCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only update your own courses.',
      });
    }

    const { title, description, category, level, topics, image, status } = req.body;

    if (title !== undefined) course.title = title.trim();
    if (description !== undefined) course.description = description.trim();
    if (category !== undefined) course.category = category.trim();
    if (level && ['Beginner', 'Intermediate', 'Advanced'].includes(level)) {
      course.level = level;
    }
    if (topics !== undefined) course.topics = parseTopics(topics);
    if (image !== undefined) course.image = image.trim();
    if (status && ['draft', 'published'].includes(status)) {
      course.status = status;
    }

    await course.save();

    return res.status(200).json({
      message: 'Course updated successfully.',
      course,
    });
  } catch (error) {
    console.error('Update course error:', error.message);
    return res.status(500).json({ message: 'Failed to update course.' });
  }
};

// @desc    Delete a course (and its materials/enrollments)
// @route   DELETE /api/courses/:id
// @access  Private (Course Owner Instructor or Admin)
const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only delete your own courses.',
      });
    }

    const assessments = await Assessment.find({ course: course._id }).select('_id');
    const assessmentIds = assessments.map((a) => a._id);

    await Promise.all([
      Question.deleteMany({ assessment: { $in: assessmentIds } }),
      Assessment.deleteMany({ course: course._id }),
      Topic.deleteMany({ course: course._id }),
      Material.deleteMany({ course: course._id }),
      Enrollment.deleteMany({ course: course._id }),
      CourseProgress.deleteMany({ course: course._id }),
      course.deleteOne(),
    ]);

    return res.status(200).json({ message: 'Course deleted successfully.' });
  } catch (error) {
    console.error('Delete course error:', error.message);
    return res.status(500).json({ message: 'Failed to delete course.' });
  }
};

// @desc    Enroll logged-in student into a published course
// @route   POST /api/courses/:id/enroll
// @access  Private (Student only)
const enrollInCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course || course.status !== 'published') {
      return res
        .status(404)
        .json({ message: 'Published course not found.' });
    }

    const existing = await Enrollment.findOne({
      student: req.user._id,
      course: course._id,
    });

    if (existing) {
      return res
        .status(409)
        .json({ message: 'You are already enrolled in this course.' });
    }

    await Enrollment.create({
      student: req.user._id,
      course: course._id,
    });

    // Notify the course instructor when a student enrolls
    if (course.instructor) {
      await Notification.create({
        recipient: course.instructor,
        title: 'New Course Enrollment',
        message: `${req.user.name} (${req.user.rollNumber || req.user.email}) enrolled in your course "${course.title}".`,
        course: course._id,
        isRead: false,
      });
    }

    return res.status(201).json({
      message: `Enrolled in "${course.title}" successfully!`,
    });
  } catch (error) {
    console.error('Enroll error:', error.message);
    return res.status(500).json({ message: 'Failed to enroll in course.' });
  }
};

// @desc    Get courses the logged-in student is enrolled in
// @route   GET /api/courses/enrolled/my
// @access  Private (Student only)
const getMyEnrolledCourses = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({ student: req.user._id })
      .populate({
        path: 'course',
        populate: {
          path: 'instructor',
          select: 'name department qualification profileImage',
        },
      })
      .sort({ enrolledAt: -1 });

    const courses = await Promise.all(
      enrollments
        .filter((e) => e.course)
        .map(async (enrollment) => {
          const [materialCount, topicCount, progress, finalAssessment] =
            await Promise.all([
              Material.countDocuments({ course: enrollment.course._id }),
              Topic.countDocuments({
                course: enrollment.course._id,
                status: 'published',
              }),
              CourseProgress.findOne({
                student: req.user._id,
                course: enrollment.course._id,
              }),
              Assessment.findOne({
                course: enrollment.course._id,
                type: 'final',
                published: true,
              }).select('_id'),
            ]);

          const finalResult = finalAssessment
            ? await Result.findOne({
                student: req.user._id,
                assessment: finalAssessment._id,
              }).select('score totalQuestions percentage passed submittedAt')
            : null;

          const isCompleted = Boolean(finalResult?.passed);
          const completedCount = progress ? progress.completedTopics.length : 0;
          const progressPercentage =
            topicCount === 0
              ? 0
              : Math.min(100, Math.round((completedCount / topicCount) * 100));
          return {
            ...enrollment.course.toObject(),
            id: enrollment.course._id,
            enrolledAt: enrollment.enrolledAt,
            materialCount,
            topicCount,
            completedCount,
            progressPercentage,
            isEnrolled: true,
            isCompleted,
            finalAssessmentId: finalAssessment?._id || null,
            finalResult: finalResult
              ? {
                  score: finalResult.score,
                  totalQuestions: finalResult.totalQuestions,
                  percentage: finalResult.percentage,
                  passed: finalResult.passed,
                  submittedAt: finalResult.submittedAt,
                }
              : null,
          };
        })
    );

    return res.status(200).json({ courses });
  } catch (error) {
    console.error('Get enrolled courses error:', error.message);
    return res
      .status(500)
      .json({ message: 'Failed to load enrolled courses.' });
  }
};

// @desc    Add a learning material to a course
// @route   POST /api/courses/:id/materials
// @access  Private (Course Owner Instructor or Admin)
const addMaterial = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only add materials to your own courses.',
      });
    }

    const { title, description, topic, topicRef, type, contentUrl, contentText } =
      req.body;

    const allowedTypes = ['pdf', 'video', 'link', 'text'];
    const materialType = allowedTypes.includes(type) ? type : 'link';

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Material title is required.' });
    }

    if (materialType === 'text' && (!contentText || !contentText.trim())) {
      return res
        .status(400)
        .json({ message: 'Please enter the explanation text.' });
    }

    if (materialType !== 'text' && (!contentUrl || !contentUrl.trim())) {
      return res
        .status(400)
        .json({ message: 'Please enter a valid resource URL.' });
    }

    // Resolve topic name automatically when a Topic ID is provided
    let topicName = topic ? topic.trim() : 'General';
    let validTopicRef = null;

    if (topicRef) {
      const topicDoc = await Topic.findOne({
        _id: topicRef,
        course: course._id,
      });
      if (topicDoc) {
        validTopicRef = topicDoc._id;
        topicName = topicDoc.title;
      }
    }

    const material = await Material.create({
      title: title.trim(),
      description: description ? description.trim() : '',
      topic: topicName,
      topicRef: validTopicRef,
      type: materialType,
      contentUrl: contentUrl ? contentUrl.trim() : '',
      contentText: contentText ? contentText.trim() : '',
      course: course._id,
      uploadedBy: course.instructor || req.user._id,
    });

    return res.status(201).json({
      message: 'Learning material added.',
      material,
    });
  } catch (error) {
    console.error('Add material error:', error.message);
    return res.status(500).json({ message: 'Failed to add material.' });
  }
};

// @desc    Get learning materials for a course (enrollment verified on backend!)
// @route   GET /api/courses/:id/materials
// @access  Private (Enrolled Student, Course Owner Instructor, or Admin)
const getCourseMaterials = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    const hasManageAccess = canManageCourse(req.user, course);

    // IMPORTANT BUSINESS RULE: Students can ONLY access materials for enrolled courses
    if (!hasManageAccess) {
      if (req.user.role !== 'student') {
        return res.status(403).json({
          message: 'You do not have access to another instructor’s course materials.',
        });
      }

      const enrollment = await Enrollment.findOne({
        student: req.user._id,
        course: course._id,
      });

      if (!enrollment) {
        return res.status(403).json({
          message: 'Please enroll in this course to access its learning materials.',
        });
      }
    }

    const materials = await Material.find({ course: course._id }).sort({
      createdAt: 1,
    });

    return res.status(200).json({ materials });
  } catch (error) {
    console.error('Get materials error:', error.message);
    return res.status(500).json({ message: 'Failed to load materials.' });
  }
};

// @desc    Delete a learning material
// @route   DELETE /api/courses/:id/materials/:materialId
// @access  Private (Course Owner Instructor or Admin)
const deleteMaterial = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only manage materials in your own courses.',
      });
    }

    await Material.findOneAndDelete({
      _id: req.params.materialId,
      course: course._id,
    });

    return res.status(200).json({ message: 'Material removed.' });
  } catch (error) {
    console.error('Delete material error:', error.message);
    return res.status(500).json({ message: 'Failed to delete material.' });
  }
};

// @desc    List students enrolled in a course
// @route   GET /api/courses/:id/students
// @access  Private (Course Owner Instructor or Admin)
const getEnrolledStudents = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only view students in your own courses.',
      });
    }

    const enrollments = await Enrollment.find({ course: course._id })
      .populate(
        'student',
        'name email rollNumber college department yearOfStudy section'
      )
      .sort({ enrolledAt: -1 });

    const totalTopics = await Topic.countDocuments({
      course: course._id,
      status: 'published',
    });

    const students = await Promise.all(
      enrollments
        .filter((e) => e.student)
        .map(async (e) => {
          const progress = await CourseProgress.findOne({
            student: e.student._id,
            course: course._id,
          });
          const completedCount = progress ? progress.completedTopics.length : 0;
          const progressPercentage =
            totalTopics === 0
              ? 0
              : Math.min(100, Math.round((completedCount / totalTopics) * 100));
          return {
            ...e.student.toObject(),
            id: e.student._id,
            enrolledAt: e.enrolledAt,
            completedCount,
            totalTopics,
            progressPercentage,
          };
        })
    );

    return res.status(200).json({ students });
  } catch (error) {
    console.error('Get enrolled students error:', error.message);
    return res.status(500).json({ message: 'Failed to load students.' });
  }
};

// @desc    Get active approved instructors ranked by total course enrollments (with their published courses)
// @route   GET /api/courses/instructors/ranked
// @access  Public / Student
const getRankedInstructors = async (req, res) => {
  try {
    const [instructors, publishedCourses] = await Promise.all([
      Instructor.find({ status: 'active' }).select(
        'name department qualification experience specialization profileImage'
      ),
      Course.find({ status: 'published' }).sort({ createdAt: -1 }),
    ]);

    // Count enrollments & published topics for every published course
    const coursesWithCounts = await Promise.all(
      publishedCourses.map(async (course) => {
        const [enrolledCount, topicCount] = await Promise.all([
          Enrollment.countDocuments({ course: course._id }),
          Topic.countDocuments({ course: course._id, status: 'published' }),
        ]);
        return {
          id: course._id,
          title: course.title,
          description: course.description,
          category: course.category,
          level: course.level || 'Beginner',
          instructorId: course.instructor ? course.instructor.toString() : null,
          enrolledCount,
          topicCount,
        };
      })
    );

    // Group courses under each instructor and compute totalEnrollments
    const ranked = instructors
      .map((inst) => {
        const instId = inst._id.toString();
        const instCourses = coursesWithCounts
          .filter((c) => c.instructorId === instId)
          .sort((a, b) => b.enrolledCount - a.enrolledCount);

        const totalEnrollments = instCourses.reduce(
          (sum, c) => sum + c.enrolledCount,
          0
        );

        return {
          id: inst._id,
          name: inst.name,
          department: inst.department,
          qualification: inst.qualification,
          experience: inst.experience || 0,
          specialization: inst.specialization,
          profileImage: inst.profileImage,
          publishedCoursesCount: instCourses.length,
          totalEnrollments,
          courses: instCourses,
        };
      })
      .sort((a, b) => {
        // Highest total enrollments first; tie-break by published courses count
        if (b.totalEnrollments !== a.totalEnrollments) {
          return b.totalEnrollments - a.totalEnrollments;
        }
        if (b.publishedCoursesCount !== a.publishedCoursesCount) {
          return b.publishedCoursesCount - a.publishedCoursesCount;
        }
        return a.name.localeCompare(b.name);
      })
      .map((inst, index) => ({
        rank: index + 1,
        ...inst,
      }));

    return res.status(200).json({ instructors: ranked });
  } catch (error) {
    console.error('Get ranked instructors error:', error.message);
    return res.status(500).json({ message: 'Failed to load ranked instructors.' });
  }
};

module.exports = {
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
};
