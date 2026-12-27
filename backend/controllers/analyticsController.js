const Course = require('../models/Course');
const Topic = require('../models/Topic');
const Enrollment = require('../models/Enrollment');
const CourseProgress = require('../models/CourseProgress');
const Result = require('../models/Result');
const Recommendation = require('../models/Recommendation');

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

// @desc    Student's personal performance analytics calculated from real MongoDB records
// @route   GET /api/analytics/student
// @access  Private (Student only)
const getStudentAnalytics = async (req, res) => {
  try {
    const [enrollmentsCount, results, recommendations] = await Promise.all([
      Enrollment.countDocuments({ student: req.user._id }),
      Result.find({ student: req.user._id })
        .populate('assessment', 'title type passingMarks')
        .populate('course', 'title category')
        .sort({ submittedAt: -1 }),
      Recommendation.find({ student: req.user._id })
        .populate('course', 'title')
        .sort({ createdAt: -1 }),
    ]);

    const completedAssessmentsCount = results.length;
    const averageScore =
      completedAssessmentsCount === 0
        ? 0
        : Math.round(
            results.reduce((sum, r) => sum + r.percentage, 0) /
              completedAssessmentsCount
          );

    // Aggregate topic-wise accuracy per (course, topic) so students always see which course each topic belongs to
    const topicMap = new Map();
    for (const r of results) {
      const courseId = r.course?._id ? String(r.course._id) : '';
      const courseTitle = r.course?.title || 'Course';
      for (const tp of r.topicPerformance || []) {
        const topicName = tp.topic || 'General';
        const key = `${courseId}::${topicName}`;
        if (!topicMap.has(key)) {
          topicMap.set(key, {
            topic: topicName,
            courseId,
            courseTitle,
            correct: 0,
            total: 0,
          });
        }
        const entry = topicMap.get(key);
        entry.correct += tp.correct;
        entry.total += tp.total;
      }
    }

    const topicAverages = Array.from(topicMap.values())
      .map((item) => ({
        ...item,
        percentage:
          item.total === 0 ? 0 : Math.round((item.correct / item.total) * 100),
      }))
      .sort((a, b) => a.percentage - b.percentage);

    const weakTopicsCount = topicAverages.filter((t) => t.percentage < 50).length;

    const recentResults = results.map((r) => ({
      id: r._id,
      assessmentId: r.assessment?._id,
      assessmentTitle: r.assessment?.title || 'Assessment',
      assessmentType: r.assessment?.type || 'topic',
      courseId: r.course?._id,
      courseTitle: r.course?.title || 'Course',
      score: r.score,
      totalQuestions: r.totalQuestions,
      percentage: r.percentage,
      passed: r.passed,
      submittedAt: r.submittedAt,
    }));

    return res.status(200).json({
      summary: {
        enrolledCoursesCount: enrollmentsCount,
        completedAssessmentsCount,
        averageScore,
        weakTopicsCount,
      },
      topicAverages,
      recentResults,
      recommendations,
    });
  } catch (error) {
    console.error('Student analytics error:', error.message);
    return res.status(500).json({ message: 'Failed to load student analytics.' });
  }
};

// @desc    Instructor/Admin class-wide performance analytics for a single course
// @route   GET /api/analytics/course/:courseId
// @access  Private (Course Owner Instructor or Admin)
const getCourseAnalytics = async (req, res) => {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only view analytics for your own courses.',
      });
    }

    const [enrollments, totalTopics, results] = await Promise.all([
      Enrollment.find({ course: course._id })
        .populate(
          'student',
          'name email rollNumber college department yearOfStudy section'
        )
        .sort({ enrolledAt: -1 }),
      Topic.countDocuments({ course: course._id, status: 'published' }),
      Result.find({ course: course._id }).sort({ submittedAt: -1 }),
    ]);

    // Map each student's progress & assessment scores
    const progressDocs = await CourseProgress.find({ course: course._id });
    const progressMap = new Map(
      progressDocs.map((p) => [String(p.student), p.completedTopics.length])
    );

    const resultsByStudent = new Map();
    const classTopicMap = new Map();

    for (const r of results) {
      const sId = String(r.student);
      if (!resultsByStudent.has(sId)) {
        resultsByStudent.set(sId, []);
      }
      resultsByStudent.get(sId).push(r);

      for (const tp of r.topicPerformance || []) {
        const key = tp.topic || 'General';
        if (!classTopicMap.has(key)) {
          classTopicMap.set(key, { topic: key, correct: 0, total: 0 });
        }
        const entry = classTopicMap.get(key);
        entry.correct += tp.correct;
        entry.total += tp.total;
      }
    }

    const studentPerformance = enrollments
      .filter((e) => e.student)
      .map((e) => {
        const sId = String(e.student._id);
        const completedCount = progressMap.get(sId) || 0;
        const progressPercentage =
          totalTopics === 0
            ? 0
            : Math.min(100, Math.round((completedCount / totalTopics) * 100));

        const sResults = resultsByStudent.get(sId) || [];
        const assessmentsTaken = sResults.length;
        const averageScore =
          assessmentsTaken === 0
            ? null
            : Math.round(
                sResults.reduce((sum, r) => sum + r.percentage, 0) /
                  assessmentsTaken
              );
        const latestScore =
          assessmentsTaken === 0 ? null : sResults[0].percentage;

        return {
          id: sId,
          name: e.student.name,
          email: e.student.email,
          rollNumber: e.student.rollNumber,
          department: e.student.department,
          yearOfStudy: e.student.yearOfStudy,
          enrolledAt: e.enrolledAt,
          completedCount,
          totalTopics,
          progressPercentage,
          assessmentsTaken,
          averageScore,
          latestScore,
        };
      });

    const topicPerformance = Array.from(classTopicMap.values())
      .map((item) => ({
        ...item,
        percentage:
          item.total === 0 ? 0 : Math.round((item.correct / item.total) * 100),
      }))
      .sort((a, b) => a.percentage - b.percentage);

    const enrolledCount = studentPerformance.length;
    const averageProgress =
      enrolledCount === 0
        ? 0
        : Math.round(
            studentPerformance.reduce((sum, s) => sum + s.progressPercentage, 0) /
              enrolledCount
          );

    const totalSubmissions = results.length;
    const averageScore =
      totalSubmissions === 0
        ? 0
        : Math.round(
            results.reduce((sum, r) => sum + r.percentage, 0) / totalSubmissions
          );

    return res.status(200).json({
      summary: {
        enrolledCount,
        averageProgress,
        averageScore,
        totalSubmissions,
      },
      topicPerformance,
      studentPerformance,
    });
  } catch (error) {
    console.error('Course analytics error:', error.message);
    return res.status(500).json({ message: 'Failed to load course analytics.' });
  }
};

module.exports = {
  getStudentAnalytics,
  getCourseAnalytics,
};
