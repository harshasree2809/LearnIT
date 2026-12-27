const Assessment = require('../models/Assessment');
const Question = require('../models/Question');
const Course = require('../models/Course');
const Topic = require('../models/Topic');
const Material = require('../models/Material');
const Enrollment = require('../models/Enrollment');
const AssessmentAttempt = require('../models/AssessmentAttempt');
const Result = require('../models/Result');
const Recommendation = require('../models/Recommendation');
const CourseProgress = require('../models/CourseProgress');
const { generateMcqsWithGemini } = require('../config/gemini');
const { evaluateRetakeStatus } = require('../utils/retakeRules');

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

// @desc    Create a Topic Quiz or Final Assessment (starts unpublished)
// @route   POST /api/assessments
// @access  Private (Course Owner Instructor or Admin)
const createAssessment = async (req, res) => {
  try {
    const {
      courseId,
      topicId,
      title,
      type,
      customPrompt,
      durationMinutes,
      passingMarks,
      resultReleased,
    } = req.body;

    if (!courseId || !title || !type) {
      return res
        .status(400)
        .json({ message: 'courseId, title, and type are required.' });
    }

    if (!['topic', 'general', 'final'].includes(type)) {
      return res
        .status(400)
        .json({ message: 'Type must be "topic", "general", or "final".' });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    if (!canManageCourse(req.user, course)) {
      return res.status(403).json({
        message: 'You can only create assessments for your own courses.',
      });
    }

    let validTopicId = null;
    if (type === 'topic') {
      if (!topicId) {
        return res
          .status(400)
          .json({ message: 'Please select a topic for a Topic Quiz.' });
      }
      const topic = await Topic.findOne({ _id: topicId, course: course._id });
      if (!topic) {
        return res.status(404).json({ message: 'Topic not found in this course.' });
      }
      validTopicId = topic._id;
    }

    const assessment = await Assessment.create({
      course: course._id,
      topic: validTopicId,
      title: title.trim(),
      type,
      customPrompt:
        type === 'general' && typeof customPrompt === 'string'
          ? customPrompt.trim().slice(0, 3000)
          : '',
      durationMinutes: Number(durationMinutes) || 15,
      passingMarks:
        passingMarks !== undefined ? Math.min(100, Math.max(0, Number(passingMarks))) : 50,
      resultReleased: resultReleased !== undefined ? Boolean(resultReleased) : true,
      published: false,
      createdBy: course.instructor || req.user._id,
    });

    return res.status(201).json({
      message:
        type === 'final'
          ? 'Final assessment created! Add and approve questions before publishing.'
          : type === 'general'
            ? 'General quiz created! Generate or add questions below before publishing.'
            : 'Topic quiz created! Add and approve questions before publishing.',
      assessment: { ...assessment.toObject(), id: assessment._id },
    });
  } catch (error) {
    console.error('Create assessment error:', error.message);
    return res.status(500).json({ message: 'Failed to create assessment.' });
  }
};

// @desc    List assessments for a course
// @route   GET /api/assessments/course/:courseId
// @access  Private (Owner Instructor, Admin, or Enrolled Student)
const getCourseAssessments = async (req, res) => {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    const isManager = canManageCourse(req.user, course);

    if (!isManager) {
      if (req.user.role !== 'student') {
        return res.status(403).json({
          message: 'You do not have access to another instructor’s assessments.',
        });
      }
      const enrollment = await Enrollment.findOne({
        student: req.user._id,
        course: course._id,
      });
      if (!enrollment) {
        return res.status(403).json({
          message: 'Please enroll in this course to view its assessments.',
        });
      }
    }

    const filter = { course: course._id };
    if (!isManager) {
      filter.published = true; // Students ONLY see published assessments
    }

    const assessments = await Assessment.find(filter)
      .populate('topic', 'title order')
      .sort({ type: 1, createdAt: 1 });

    const [totalPublishedTopics, studentProgress, passedTopicQuizIds] =
      req.user.role === 'student'
        ? await Promise.all([
            Topic.countDocuments({ course: course._id, status: 'published' }),
            CourseProgress.findOne({
              student: req.user._id,
              course: course._id,
            }),
            Result.find({
              student: req.user._id,
              course: course._id,
              passed: true,
            }).select('assessment'),
          ])
        : [0, null, []];

    const passedQuizSet = new Set(
      (passedTopicQuizIds || []).map((r) => String(r.assessment))
    );
    const publishedTopicQuizzes = assessments.filter(
      (a) => a.type === 'topic' && a.published
    );
    const remainingTopicQuizTitles =
      req.user.role === 'student'
        ? publishedTopicQuizzes
            .filter((q) => !passedQuizSet.has(String(q._id)))
            .map((q) => q.title)
        : [];
    const allTopicsDone =
      totalPublishedTopics === 0 ||
      (studentProgress ? studentProgress.completedTopics.length : 0) >=
        totalPublishedTopics;

    const withCounts = await Promise.all(
      assessments.map(async (item) => {
        const [approvedCount, pendingCount, rejectedCount] = await Promise.all([
          Question.countDocuments({ assessment: item._id, status: 'approved' }),
          Question.countDocuments({ assessment: item._id, status: 'pending' }),
          Question.countDocuments({ assessment: item._id, status: 'rejected' }),
        ]);

        let attemptStatus = 'not_started';
        let myResult = null;
        let retakeInfo = null;
        let finalLockInfo = null;

        if (req.user.role === 'student') {
          const [attempt, result] = await Promise.all([
            AssessmentAttempt.findOne({
              student: req.user._id,
              assessment: item._id,
            }).select('status expiresAt attemptNumber'),
            Result.findOne({
              student: req.user._id,
              assessment: item._id,
            }).select('score totalQuestions percentage passed submittedAt'),
          ]);

          if (attempt) attemptStatus = attempt.status;
          if (result) {
            myResult = {
              score: result.score,
              totalQuestions: result.totalQuestions,
              percentage: result.percentage,
              passed: result.passed,
              submittedAt: result.submittedAt,
            };
          }

          retakeInfo = evaluateRetakeStatus({
            assessment: item,
            result,
            totalTopics: totalPublishedTopics,
            completedTopicsCount: studentProgress
              ? studentProgress.completedTopics.length
              : 0,
            allQuizzesPassed: remainingTopicQuizTitles.length === 0,
          });

          if (item.type === 'final' && !result?.passed) {
            const missingQuizzes = remainingTopicQuizTitles.length > 0;
            finalLockInfo = {
              locked: !allTopicsDone || missingQuizzes,
              missingTopics: !allTopicsDone,
              remainingQuizzes: remainingTopicQuizTitles,
            };
          }
        }

        return {
          ...item.toObject(),
          id: item._id,
          approvedCount,
          pendingCount: isManager ? pendingCount : 0,
          rejectedCount: isManager ? rejectedCount : 0,
          attemptStatus,
          myResult,
          retakeInfo,
          finalLockInfo,
        };
      })
    );

    return res.status(200).json({ assessments: withCounts });
  } catch (error) {
    console.error('Get course assessments error:', error.message);
    return res.status(500).json({ message: 'Failed to load assessments.' });
  }
};

// @desc    Get single assessment with ALL questions (Instructor/Admin only — never leaks answers to students)
// @route   GET /api/assessments/:id
// @access  Private (Course Owner Instructor or Admin)
const getAssessmentById = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id)
      .populate('course', 'title category level instructor')
      .populate('topic', 'title order description');

    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    if (!canManageCourse(req.user, assessment.course)) {
      return res.status(403).json({
        message: 'You do not have permission to view this assessment.',
      });
    }

    const questions = await Question.find({ assessment: assessment._id }).sort({
      createdAt: 1,
    });

    const topics = await Topic.find({ course: assessment.course._id })
      .select('title order')
      .sort({ order: 1 });

    return res.status(200).json({
      assessment: { ...assessment.toObject(), id: assessment._id },
      questions: questions.map((q) => ({ ...q.toObject(), id: q._id })),
      courseTopics: topics.map((t) => ({ ...t.toObject(), id: t._id })),
    });
  } catch (error) {
    console.error('Get assessment error:', error.message);
    return res.status(500).json({ message: 'Failed to load assessment.' });
  }
};

// @desc    Update assessment settings (title, duration, passingMarks, resultReleased)
// @route   PATCH /api/assessments/:id
// @access  Private (Course Owner Instructor or Admin)
const updateAssessment = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id).populate('course');
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    if (!canManageCourse(req.user, assessment.course)) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    const { title, customPrompt, durationMinutes, passingMarks, resultReleased } = req.body;
    if (title !== undefined && title.trim()) assessment.title = title.trim();
    if (customPrompt !== undefined && typeof customPrompt === 'string') {
      assessment.customPrompt = customPrompt.trim().slice(0, 3000);
    }
    if (durationMinutes !== undefined) {
      assessment.durationMinutes = Math.max(1, Number(durationMinutes) || 15);
    }
    if (passingMarks !== undefined) {
      assessment.passingMarks = Math.min(100, Math.max(0, Number(passingMarks)));
    }
    if (resultReleased !== undefined) {
      assessment.resultReleased = Boolean(resultReleased);
    }

    await assessment.save();

    return res.status(200).json({
      message: 'Assessment updated.',
      assessment: { ...assessment.toObject(), id: assessment._id },
    });
  } catch (error) {
    console.error('Update assessment error:', error.message);
    return res.status(500).json({ message: 'Failed to update assessment.' });
  }
};

// @desc    Publish or unpublish an assessment (requires >= 1 APPROVED question to publish!)
// @route   PATCH /api/assessments/:id/publish
// @access  Private (Course Owner Instructor or Admin)
const togglePublishAssessment = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id).populate('course');
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    if (!canManageCourse(req.user, assessment.course)) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    const nextPublished = !assessment.published;

    if (nextPublished) {
      const approvedCount = await Question.countDocuments({
        assessment: assessment._id,
        status: 'approved',
      });
      if (approvedCount === 0) {
        return res.status(400).json({
          message:
            'Cannot publish yet. Add and approve at least 1 question first.',
        });
      }
    }

    assessment.published = nextPublished;
    await assessment.save();

    return res.status(200).json({
      message: nextPublished
        ? 'Assessment published! Enrolled students can now see it.'
        : 'Assessment moved back to draft.',
      assessment: { ...assessment.toObject(), id: assessment._id },
    });
  } catch (error) {
    console.error('Publish assessment error:', error.message);
    return res.status(500).json({ message: 'Failed to update publish status.' });
  }
};

// @desc    Delete an assessment and all its questions
// @route   DELETE /api/assessments/:id
// @access  Private (Course Owner Instructor or Admin)
const deleteAssessment = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id).populate('course');
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    if (!canManageCourse(req.user, assessment.course)) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    const results = await Result.find({ assessment: assessment._id }).select('_id');
    const resultIds = results.map((r) => r._id);

    await Promise.all([
      Recommendation.deleteMany({ result: { $in: resultIds } }),
      Result.deleteMany({ assessment: assessment._id }),
      AssessmentAttempt.deleteMany({ assessment: assessment._id }),
      Question.deleteMany({ assessment: assessment._id }),
      assessment.deleteOne(),
    ]);

    return res.status(200).json({ message: 'Assessment deleted.' });
  } catch (error) {
    console.error('Delete assessment error:', error.message);
    return res.status(500).json({ message: 'Failed to delete assessment.' });
  }
};

// @desc    Add a manual MCQ question (directly saved as status = "approved")
// @route   POST /api/assessments/:id/questions/manual
// @access  Private (Course Owner Instructor or Admin)
const addManualQuestion = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id).populate('course');
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    if (!canManageCourse(req.user, assessment.course)) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    const { question, options, correctAnswer, topic, topicRef, difficulty } =
      req.body;

    if (!question || !question.trim()) {
      return res.status(400).json({ message: 'Question text is required.' });
    }

    if (
      !Array.isArray(options) ||
      options.length !== 4 ||
      options.some((opt) => !opt || !opt.trim())
    ) {
      return res
        .status(400)
        .json({ message: 'All 4 options (A, B, C, D) are required.' });
    }

    const correctIdx = Number(correctAnswer);
    if (Number.isNaN(correctIdx) || correctIdx < 0 || correctIdx > 3) {
      return res
        .status(400)
        .json({ message: 'Correct answer must be between 0 (A) and 3 (D).' });
    }

    let topicName = topic ? topic.trim() : 'General';
    let validTopicRef = topicRef || assessment.topic || null;

    if (validTopicRef) {
      const topicDoc = await Topic.findOne({
        _id: validTopicRef,
        course: assessment.course._id,
      });
      if (topicDoc) {
        topicName = topicDoc.title;
        validTopicRef = topicDoc._id;
      } else {
        validTopicRef = null;
      }
    }

    const newQuestion = await Question.create({
      assessment: assessment._id,
      question: question.trim(),
      options: options.map((opt) => opt.trim()),
      correctAnswer: correctIdx,
      topic: topicName,
      topicRef: validTopicRef,
      difficulty: ['Easy', 'Medium', 'Hard'].includes(difficulty)
        ? difficulty
        : 'Medium',
      source: 'manual',
      status: 'approved', // Instructor wrote it directly, so auto-approved
    });

    return res.status(201).json({
      message: 'Question added!',
      question: { ...newQuestion.toObject(), id: newQuestion._id },
    });
  } catch (error) {
    console.error('Add manual question error:', error.message);
    return res.status(500).json({ message: 'Failed to add question.' });
  }
};

// @desc    Edit or approve/reject a question
// @route   PATCH /api/questions/:questionId
// @access  Private (Course Owner Instructor or Admin)
const updateQuestion = async (req, res) => {
  try {
    const questionDoc = await Question.findById(req.params.questionId);
    if (!questionDoc) {
      return res.status(404).json({ message: 'Question not found.' });
    }

    const assessment = await Assessment.findById(questionDoc.assessment).populate(
      'course'
    );
    if (!assessment || !canManageCourse(req.user, assessment.course)) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    const { question, options, correctAnswer, topic, topicRef, difficulty, status } =
      req.body;

    if (question !== undefined && question.trim()) {
      questionDoc.question = question.trim();
    }
    if (
      Array.isArray(options) &&
      options.length === 4 &&
      options.every((opt) => opt && opt.trim())
    ) {
      questionDoc.options = options.map((opt) => opt.trim());
    }
    if (correctAnswer !== undefined) {
      const idx = Number(correctAnswer);
      if (!Number.isNaN(idx) && idx >= 0 && idx <= 3) {
        questionDoc.correctAnswer = idx;
      }
    }
    if (difficulty && ['Easy', 'Medium', 'Hard'].includes(difficulty)) {
      questionDoc.difficulty = difficulty;
    }
    if (topic !== undefined && topic.trim()) {
      questionDoc.topic = topic.trim();
    }
    if (topicRef !== undefined) {
      if (topicRef) {
        const topicDoc = await Topic.findById(topicRef);
        if (topicDoc) {
          questionDoc.topicRef = topicDoc._id;
          questionDoc.topic = topicDoc.title;
        }
      } else {
        questionDoc.topicRef = null;
      }
    }
    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      questionDoc.status = status;
    }

    await questionDoc.save();

    return res.status(200).json({
      message: 'Question updated.',
      question: { ...questionDoc.toObject(), id: questionDoc._id },
    });
  } catch (error) {
    console.error('Update question error:', error.message);
    return res.status(500).json({ message: 'Failed to update question.' });
  }
};

// @desc    Generate MCQ questions using Gemini AI (ALWAYS saved as status = "pending")
// @route   POST /api/assessments/:id/questions/generate-ai
// @access  Private (Course Owner Instructor or Admin)
const generateAIQuestions = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id).populate('course');
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    if (!canManageCourse(req.user, assessment.course)) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    const {
      topicRef,
      customPrompt = '',
      difficulty = 'Medium',
      count = 5,
      useMaterials = true,
    } = req.body;

    const safeCount = Math.min(50, Math.max(1, Number(count) || 5));
    const safeDifficulty = ['Easy', 'Medium', 'Hard'].includes(difficulty)
      ? difficulty
      : 'Medium';

    // Use instructor's custom matter if provided, otherwise fall back to saved assessment.customPrompt
    const effectiveCustomPrompt =
      typeof customPrompt === 'string' && customPrompt.trim()
        ? customPrompt.trim().slice(0, 3000)
        : (assessment.customPrompt || '').trim();

    if (
      assessment.type === 'general' &&
      effectiveCustomPrompt &&
      effectiveCustomPrompt !== assessment.customPrompt
    ) {
      assessment.customPrompt = effectiveCustomPrompt;
      await assessment.save();
    }

    // Gather topic & learning material context from MongoDB
    let targetTopic = null;
    const effectiveTopicId = topicRef || assessment.topic || null;

    if (effectiveTopicId) {
      targetTopic = await Topic.findOne({
        _id: effectiveTopicId,
        course: assessment.course._id,
      });
    }

    let materialNotes = '';
    if (useMaterials) {
      const matFilter = targetTopic
        ? { course: assessment.course._id, topicRef: targetTopic._id }
        : { course: assessment.course._id };

      const mats = await Material.find(matFilter)
        .select('title description contentText')
        .limit(8);

      materialNotes = mats
        .map((m) =>
          [m.title, m.description, m.contentText].filter(Boolean).join(': ')
        )
        .filter(Boolean)
        .join('\n')
        .slice(0, 2000);
    }

    const generated = await generateMcqsWithGemini({
      courseTitle: assessment.course.title,
      topicTitle: targetTopic ? targetTopic.title : '',
      topicDescription: targetTopic ? targetTopic.description : '',
      customPrompt: effectiveCustomPrompt,
      materialNotes,
      difficulty: safeDifficulty,
      count: safeCount,
    });

    // Save every AI question as "pending" — MUST be reviewed & approved by instructor!
    const docs = await Question.insertMany(
      generated.map((item) => ({
        assessment: assessment._id,
        question: item.question,
        options: item.options,
        correctAnswer: item.correctAnswer,
        topic: targetTopic ? targetTopic.title : item.topic,
        topicRef: targetTopic ? targetTopic._id : null,
        difficulty: item.difficulty,
        source: 'AI',
        status: 'pending',
      }))
    );

    return res.status(201).json({
      message: `Generated ${docs.length} AI questions! Review and approve them below before publishing.`,
      questions: docs.map((q) => ({ ...q.toObject(), id: q._id })),
    });
  } catch (error) {
    console.error('AI generate error:', error.message);
    return res.status(500).json({
      message: error.message || 'Failed to generate AI questions.',
    });
  }
};

// @desc    Approve ALL pending questions in an assessment (bulk review action)
// @route   PATCH /api/assessments/:id/questions/approve-all
// @access  Private (Course Owner Instructor or Admin)
const approveAllPendingQuestions = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id).populate(
      'course'
    );
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }
    if (!canManageCourse(req.user, assessment.course)) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    const result = await Question.updateMany(
      { assessment: assessment._id, status: 'pending' },
      { $set: { status: 'approved' } }
    );

    return res.status(200).json({
      message:
        result.modifiedCount > 0
          ? `Approved all ${result.modifiedCount} pending question${result.modifiedCount === 1 ? '' : 's'}!`
          : 'No pending questions to approve.',
      approvedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error('Approve all questions error:', error.message);
    return res.status(500).json({ message: 'Failed to approve questions.' });
  }
};

// @desc    Delete a question
// @route   DELETE /api/questions/:questionId
// @access  Private (Course Owner Instructor or Admin)
const deleteQuestion = async (req, res) => {
  try {
    const questionDoc = await Question.findById(req.params.questionId);
    if (!questionDoc) {
      return res.status(404).json({ message: 'Question not found.' });
    }

    const assessment = await Assessment.findById(questionDoc.assessment).populate(
      'course'
    );
    if (!assessment || !canManageCourse(req.user, assessment.course)) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    await questionDoc.deleteOne();
    return res.status(200).json({ message: 'Question deleted.' });
  } catch (error) {
    console.error('Delete question error:', error.message);
    return res.status(500).json({ message: 'Failed to delete question.' });
  }
};

module.exports = {
  createAssessment,
  getCourseAssessments,
  getAssessmentById,
  updateAssessment,
  togglePublishAssessment,
  deleteAssessment,
  addManualQuestion,
  generateAIQuestions,
  approveAllPendingQuestions,
  updateQuestion,
  deleteQuestion,
};
