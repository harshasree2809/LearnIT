const Assessment = require('../models/Assessment');
const Question = require('../models/Question');
const Enrollment = require('../models/Enrollment');
const Topic = require('../models/Topic');
const Material = require('../models/Material');
const CourseProgress = require('../models/CourseProgress');
const AssessmentAttempt = require('../models/AssessmentAttempt');
const Result = require('../models/Result');
const Recommendation = require('../models/Recommendation');
const Course = require('../models/Course');
const { generateEncouragingRecommendation } = require('../config/gemini');
const { TEN_HOURS_MS, evaluateRetakeStatus } = require('../utils/retakeRules');

// Small grace window (seconds) to avoid failing auto-submits due to network delay
const GRACE_WINDOW_MS = 15 * 1000;

// Helper: grade an attempt against stored correct answers in MongoDB
const gradeAndSaveResult = async ({
  attempt,
  assessment,
  submittedAnswers,
  wasExpired = false,
}) => {
  const approvedQuestions = await Question.find({
    assessment: assessment._id,
    status: 'approved',
  }).sort({ createdAt: 1 });

  // Build lookup map of student's answers: { questionId -> selectedOption }
  const answerMap = new Map();
  for (const ans of submittedAnswers || []) {
    if (ans && ans.questionId && ans.selectedOption !== undefined && ans.selectedOption !== null) {
      answerMap.set(String(ans.questionId), Number(ans.selectedOption));
    }
  }

  let correctCount = 0;
  const gradedAnswers = [];
  const topicBuckets = new Map();

  for (const q of approvedQuestions) {
    const qIdStr = String(q._id);
    const selectedOption = answerMap.has(qIdStr) ? answerMap.get(qIdStr) : null;
    const isCorrect = selectedOption !== null && selectedOption === q.correctAnswer;

    if (isCorrect) correctCount += 1;

    gradedAnswers.push({
      questionId: q._id,
      question: q.question,
      options: q.options,
      selectedOption,
      correctAnswer: q.correctAnswer,
      isCorrect,
      topic: q.topic || 'General',
    });

    // Track real topic-wise performance
    const topicKey = q.topic || 'General';
    if (!topicBuckets.has(topicKey)) {
      topicBuckets.set(topicKey, {
        topic: topicKey,
        topicRef: q.topicRef || null,
        correct: 0,
        total: 0,
      });
    }
    const bucket = topicBuckets.get(topicKey);
    bucket.total += 1;
    if (isCorrect) bucket.correct += 1;
  }

  const totalQuestions = approvedQuestions.length;
  const wrongCount = totalQuestions - correctCount;
  const percentage =
    totalQuestions === 0 ? 0 : Math.round((correctCount / totalQuestions) * 100);
  const passed = percentage >= assessment.passingMarks;

  const topicPerformance = Array.from(topicBuckets.values()).map((item) => ({
    topic: item.topic,
    topicRef: item.topicRef,
    correct: item.correct,
    total: item.total,
    percentage: Math.round((item.correct / item.total) * 100),
  }));

  // Mark attempt completed
  attempt.answers = Array.from(answerMap.entries()).map(
    ([questionId, selectedOption]) => ({ questionId, selectedOption })
  );
  attempt.submittedAt = new Date();
  attempt.status = wasExpired ? 'expired' : 'submitted';
  await attempt.save();

  // Save (or update on retake) the graded Result so analytics always reflect latest attempt
  const nextAttemptNum = attempt.attemptNumber || 1;
  const result = await Result.findOneAndUpdate(
    { student: attempt.student, assessment: assessment._id },
    {
      $set: {
        course: assessment.course,
        score: correctCount,
        totalQuestions,
        correctCount,
        wrongCount,
        percentage,
        passed,
        attemptNumber: nextAttemptNum,
        topicPerformance,
        answers: gradedAnswers,
        submittedAt: attempt.submittedAt,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  // Set 10-hour cooldown on Topic / General Quiz when score < 50%
  if (
    (assessment.type === 'topic' || assessment.type === 'general') &&
    percentage < 50
  ) {
    attempt.nextRetryAt = new Date(attempt.submittedAt.getTime() + TEN_HOURS_MS);
  } else {
    attempt.nextRetryAt = null;
  }
  await attempt.save();

  // Clear older recommendations from a previous attempt of THIS result so improved topics disappear cleanly
  await Recommendation.deleteMany({
    student: attempt.student,
    result: result._id,
  });

  // BUSINESS RULE: Failed Final Assessment -> reset ALL topics AND ALL topic quizzes back to Topic 1!
  let courseRestarted = false;
  if (assessment.type === 'final' && !passed) {
    await CourseProgress.findOneAndUpdate(
      { student: attempt.student, course: assessment.course },
      {
        $set: {
          completedTopics: [],
          overallPercentage: 0,
          finalResetAt: new Date(),
          lastAccessedAt: new Date(),
        },
      },
      { upsert: true }
    );

    // Also clear all Topic Quiz attempts, results, and old recommendations for this student in this course
    // so they must re-learn EVERY topic AND retake EVERY topic quiz before retrying the Final Assessment!
    const topicQuizzes = await Assessment.find({
      course: assessment.course,
      type: 'topic',
    }).select('_id');
    const topicQuizIds = topicQuizzes.map((q) => q._id);

    if (topicQuizIds.length > 0) {
      const oldQuizResults = await Result.find({
        student: attempt.student,
        assessment: { $in: topicQuizIds },
      }).select('_id');
      const oldResultIds = oldQuizResults.map((r) => r._id);

      await Promise.all([
        AssessmentAttempt.deleteMany({
          student: attempt.student,
          assessment: { $in: topicQuizIds },
        }),
        Result.deleteMany({
          student: attempt.student,
          assessment: { $in: topicQuizIds },
        }),
        oldResultIds.length > 0
          ? Recommendation.deleteMany({
              student: attempt.student,
              result: { $in: oldResultIds },
            })
          : Promise.resolve(),
      ]);
    }

    courseRestarted = true;
  }

  // BUSINESS RULE: Personalized AI feedback for ALL 3 score tiers
  //   - < 50%     -> 'needs_review' (weak topic recommendation + 10h review pause)
  //   - 50% - 79% -> 'improve'      (helpful tips to push up to 80%+ mastery)
  //   - >= 80%    -> 'mastered'     (warm AI praise encouraging further learning)
  const createdRecommendations = [];

  if (topicPerformance.length > 0) {
    const courseDoc = await Course.findById(assessment.course).select('title');
    const courseTitle = courseDoc?.title || 'this course';

    for (const tp of topicPerformance) {
      const tier =
        tp.percentage >= 80
          ? 'mastered'
          : tp.percentage >= 50
            ? 'improve'
            : 'needs_review';

      let mats = [];
      if (tp.topicRef) {
        mats = await Material.find({
          course: assessment.course,
          topicRef: tp.topicRef,
        })
          .select('title')
          .limit(3);
      }
      if (mats.length === 0) {
        mats = await Material.find({ course: assessment.course })
          .select('title')
          .limit(3);
      }

      const materialTitles = mats.map((m) => m.title);
      const wrongQuestions = gradedAnswers
        .filter((a) => !a.isCorrect && (a.topic || 'General') === tp.topic)
        .map((a) => a.question);

      const message = await generateEncouragingRecommendation({
        topic: tp.topic,
        percentage: tp.percentage,
        correct: tp.correct,
        total: tp.total,
        courseTitle,
        wrongQuestions,
        materialTitles,
        tier,
      });

      const rec = await Recommendation.create({
        student: attempt.student,
        course: assessment.course,
        result: result._id,
        topic: tp.topic,
        topicRef: tp.topicRef,
        percentage: tp.percentage,
        tier,
        message,
      });
      createdRecommendations.push(rec);
    }
  }

  const [totalTopics, progressDoc, courseTopicQuizzes] = await Promise.all([
    Topic.countDocuments({ course: assessment.course, status: 'published' }),
    CourseProgress.findOne({
      student: attempt.student,
      course: assessment.course,
    }),
    Assessment.find({
      course: assessment.course,
      type: 'topic',
      published: true,
    }).select('_id'),
  ]);
  const passedTopicCount =
    courseTopicQuizzes.length === 0
      ? 0
      : await Result.countDocuments({
          student: attempt.student,
          assessment: { $in: courseTopicQuizzes.map((q) => q._id) },
          passed: true,
        });
  const allQuizzesPassed = passedTopicCount >= courseTopicQuizzes.length;

  const retakeInfo = evaluateRetakeStatus({
    assessment,
    result,
    totalTopics,
    completedTopicsCount: progressDoc ? progressDoc.completedTopics.length : 0,
    allQuizzesPassed,
  });

  return {
    result,
    recommendations: createdRecommendations,
    retakeInfo,
    courseRestarted,
  };
};

// Hide correctAnswer in response if instructor has not released results yet
const formatResultForStudent = (result, assessment) => {
  const obj = result.toObject ? result.toObject() : { ...result };
  if (!assessment.resultReleased) {
    obj.answers = (obj.answers || []).map(({ correctAnswer, ...rest }) => rest);
  }
  return {
    ...obj,
    id: obj._id,
    resultReleased: assessment.resultReleased,
  };
};

// @desc    Start or resume a student assessment attempt (never sends correctAnswer!)
// @route   POST /api/assessments/:id/start
// @access  Private (Enrolled Student only)
const startOrResumeAttempt = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id)
      .populate({
        path: 'course',
        select: 'title category level instructor',
        populate: { path: 'instructor', select: 'name department' },
      })
      .populate('topic', 'title order');

    if (!assessment || !assessment.published) {
      return res.status(404).json({ message: 'Published assessment not found.' });
    }

    // 1. Verify enrollment on backend
    const enrollment = await Enrollment.findOne({
      student: req.user._id,
      course: assessment.course._id,
    });
    if (!enrollment) {
      return res.status(403).json({
        message: 'You must be enrolled in this course to attempt this assessment.',
      });
    }

    // 2. If Final Assessment, verify ALL published topics AND ALL published topic quizzes are completed/passed
    if (assessment.type === 'final') {
      const [totalTopics, progress, topicQuizzes] = await Promise.all([
        Topic.countDocuments({ course: assessment.course._id, status: 'published' }),
        CourseProgress.findOne({
          student: req.user._id,
          course: assessment.course._id,
        }),
        Assessment.find({
          course: assessment.course._id,
          type: 'topic',
          published: true,
        }).select('_id title'),
      ]);

      const completedCount = progress ? progress.completedTopics.length : 0;
      if (totalTopics > 0 && completedCount < totalTopics) {
        return res.status(403).json({
          message:
            'Complete all course topics before starting the Final Assessment.',
        });
      }

      if (topicQuizzes.length > 0) {
        const passedResults = await Result.find({
          student: req.user._id,
          assessment: { $in: topicQuizzes.map((q) => q._id) },
          passed: true,
        }).select('assessment');
        const passedSet = new Set(passedResults.map((r) => String(r.assessment)));
        const remainingQuizzes = topicQuizzes.filter(
          (q) => !passedSet.has(String(q._id))
        );

        if (remainingQuizzes.length > 0) {
          return res.status(403).json({
            message: `Complete and pass every topic quiz before starting the Final Assessment. Remaining: ${remainingQuizzes
              .map((q) => q.title)
              .join(', ')}.`,
          });
        }
      }
    }

    // 3. Check existing attempt & result (enforces retake cooldown, 80% mastery & Final 1-chance reset!)
    let attempt = await AssessmentAttempt.findOne({
      student: req.user._id,
      assessment: assessment._id,
    });
    const existingResult = await Result.findOne({
      student: req.user._id,
      assessment: assessment._id,
    });
    const wantsRetake = Boolean(req.body?.retake || req.query?.retake === 'true');

    if (attempt && (attempt.status === 'submitted' || attempt.status === 'expired')) {
      const [totalTopics, progress] = await Promise.all([
        Topic.countDocuments({ course: assessment.course._id, status: 'published' }),
        CourseProgress.findOne({
          student: req.user._id,
          course: assessment.course._id,
        }),
      ]);
      const retakeInfo = evaluateRetakeStatus({
        assessment,
        result: existingResult,
        totalTopics,
        completedTopicsCount: progress ? progress.completedTopics.length : 0,
      });

      if (!wantsRetake || !retakeInfo.canRetake) {
        return res.status(400).json({
          message: wantsRetake
            ? retakeInfo.message || 'You cannot retake this assessment right now.'
            : 'You have already submitted this assessment.',
          retakeInfo,
        });
      }

      // Reset attempt cleanly for allowed retake (preserves unique { student, assessment } index!)
      const startedAt = new Date();
      attempt.startedAt = startedAt;
      attempt.expiresAt = new Date(
        startedAt.getTime() + assessment.durationMinutes * 60 * 1000
      );
      attempt.submittedAt = null;
      attempt.status = 'in_progress';
      attempt.answers = [];
      attempt.nextRetryAt = null;
      attempt.attemptNumber = (attempt.attemptNumber || 1) + 1;
      await attempt.save();
    }

    // 4. Create new attempt with server-side startedAt & expiresAt if none exists
    // Handle E11000 safely in case two requests race (e.g., React StrictMode double-mount)
    if (!attempt) {
      const startedAt = new Date();
      const expiresAt = new Date(
        startedAt.getTime() + assessment.durationMinutes * 60 * 1000
      );
      try {
        attempt = await AssessmentAttempt.create({
          student: req.user._id,
          assessment: assessment._id,
          startedAt,
          expiresAt,
          status: 'in_progress',
          answers: [],
        });
      } catch (createErr) {
        if (createErr.code === 11000) {
          attempt = await AssessmentAttempt.findOne({
            student: req.user._id,
            assessment: assessment._id,
          });
        } else {
          throw createErr;
        }
      }
    }

    // 5. If timer already expired while away, auto-grade using saved answers!
    if (Date.now() > attempt.expiresAt.getTime() + GRACE_WINDOW_MS) {
      const { result, recommendations, retakeInfo, courseRestarted } =
        await gradeAndSaveResult({
          attempt,
          assessment,
          submittedAnswers: attempt.answers,
          wasExpired: true,
        });
      return res.status(200).json({
        autoSubmitted: true,
        message: 'Time expired. Your saved answers were submitted automatically.',
        result: formatResultForStudent(result, assessment),
        recommendations,
        retakeInfo,
        courseRestarted,
      });
    }

    // 6. Fetch ONLY approved questions and STRICTLY hide correctAnswer
    const questions = await Question.find({
      assessment: assessment._id,
      status: 'approved',
    })
      .select('-correctAnswer')
      .sort({ createdAt: 1 });

    if (questions.length === 0) {
      return res
        .status(400)
        .json({ message: 'No approved questions available in this assessment.' });
    }

    return res.status(200).json({
      attempt: {
        id: attempt._id,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        status: attempt.status,
        answers: attempt.answers,
      },
      assessment: {
        id: assessment._id,
        title: assessment.title,
        type: assessment.type,
        durationMinutes: assessment.durationMinutes,
        passingMarks: assessment.passingMarks,
        course: assessment.course,
        topic: assessment.topic,
      },
      questions: questions.map((q) => ({ ...q.toObject(), id: q._id })),
    });
  } catch (error) {
    console.error('Start attempt error:', error.message);
    return res.status(500).json({ message: 'Failed to start assessment.' });
  }
};

// @desc    Auto-save a student's selected answer so it survives browser refresh
// @route   PATCH /api/assessments/:id/answer
// @access  Private (Student)
const saveDraftAnswer = async (req, res) => {
  try {
    const { questionId, selectedOption } = req.body;
    const optionIdx = Number(selectedOption);

    if (!questionId || Number.isNaN(optionIdx) || optionIdx < 0 || optionIdx > 3) {
      return res.status(400).json({ message: 'Invalid questionId or option.' });
    }

    const attempt = await AssessmentAttempt.findOne({
      student: req.user._id,
      assessment: req.params.id,
    });

    if (!attempt) {
      return res.status(404).json({ message: 'Active attempt not found.' });
    }

    if (attempt.status !== 'in_progress') {
      return res
        .status(400)
        .json({ message: 'This assessment has already been submitted.' });
    }

    if (Date.now() > attempt.expiresAt.getTime() + GRACE_WINDOW_MS) {
      return res.status(400).json({ message: 'Assessment timer has expired.' });
    }

    const existingIdx = attempt.answers.findIndex(
      (a) => String(a.questionId) === String(questionId)
    );
    if (existingIdx >= 0) {
      attempt.answers[existingIdx].selectedOption = optionIdx;
    } else {
      attempt.answers.push({ questionId, selectedOption: optionIdx });
    }

    await attempt.save();
    return res.status(200).json({ saved: true });
  } catch (error) {
    console.error('Save draft answer error:', error.message);
    return res.status(500).json({ message: 'Failed to save answer.' });
  }
};

// @desc    Submit assessment, prevent duplicates, grade on backend & generate <50% recommendations
// @route   POST /api/assessments/:id/submit
// @access  Private (Student)
const submitAttempt = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    const attempt = await AssessmentAttempt.findOne({
      student: req.user._id,
      assessment: assessment._id,
    });

    if (!attempt) {
      return res.status(404).json({ message: 'No active attempt found.' });
    }

    // DUPLICATE SUBMISSION GUARD (checks active attempt status only — retakes reset attempt to in_progress)
    if (attempt.status === 'submitted' || attempt.status === 'expired') {
      return res.status(400).json({
        message: 'You have already submitted this assessment.',
      });
    }

    // TIMER CHECK: if late past grace window, grade only what was auto-saved before expiry
    const isLate = Date.now() > attempt.expiresAt.getTime() + GRACE_WINDOW_MS;
    const answersToGrade = isLate
      ? attempt.answers
      : req.body.answers || attempt.answers;

    const { result, recommendations, retakeInfo, courseRestarted } =
      await gradeAndSaveResult({
        attempt,
        assessment,
        submittedAnswers: answersToGrade,
        wasExpired: isLate,
      });

    return res.status(200).json({
      message: courseRestarted
        ? 'You did not pass the Final Assessment. All topics and topic quizzes have been reset — review every topic and pass every topic quiz again to unlock another attempt.'
        : isLate
          ? 'Time expired. Your saved answers were graded automatically.'
          : 'Assessment submitted and graded!',
      result: formatResultForStudent(result, assessment),
      recommendations,
      retakeInfo,
      courseRestarted,
    });
  } catch (error) {
    console.error('Submit attempt error:', error.message);
    return res.status(500).json({ message: 'Failed to submit assessment.' });
  }
};

// @desc    Get logged-in student's result for a specific assessment
// @route   GET /api/results/assessment/:assessmentId
// @access  Private (Student)
const getResultByAssessment = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.assessmentId)
      .populate({
        path: 'course',
        select: 'title category level instructor',
        populate: { path: 'instructor', select: 'name department' },
      })
      .populate('topic', 'title');
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    const result = await Result.findOne({
      student: req.user._id,
      assessment: assessment._id,
    });
    if (!result) {
      return res.status(404).json({ message: 'Result not found yet.' });
    }

    const recommendations = await Recommendation.find({
      student: req.user._id,
      result: result._id,
    });

    const [totalTopics, progressDoc] = await Promise.all([
      Topic.countDocuments({ course: assessment.course._id, status: 'published' }),
      CourseProgress.findOne({
        student: req.user._id,
        course: assessment.course._id,
      }),
    ]);
    const retakeInfo = evaluateRetakeStatus({
      assessment,
      result,
      totalTopics,
      completedTopicsCount: progressDoc ? progressDoc.completedTopics.length : 0,
    });

    return res.status(200).json({
      assessment: {
        id: assessment._id,
        title: assessment.title,
        type: assessment.type,
        passingMarks: assessment.passingMarks,
        course: assessment.course,
        topic: assessment.topic,
      },
      result: formatResultForStudent(result, assessment),
      recommendations,
      retakeInfo,
    });
  } catch (error) {
    console.error('Get result error:', error.message);
    return res.status(500).json({ message: 'Failed to load result.' });
  }
};

// @desc    Get all results belonging to the logged-in student
// @route   GET /api/results/my
// @access  Private (Student)
const getMyResults = async (req, res) => {
  try {
    const results = await Result.find({ student: req.user._id })
      .populate('assessment', 'title type passingMarks resultReleased')
      .populate('course', 'title category')
      .sort({ submittedAt: -1 });

    const formatted = results.map((r) => ({
      id: r._id,
      assessment: r.assessment,
      course: r.course,
      score: r.score,
      totalQuestions: r.totalQuestions,
      percentage: r.percentage,
      passed: r.passed,
      topicPerformance: r.topicPerformance,
      submittedAt: r.submittedAt,
    }));

    return res.status(200).json({ results: formatted });
  } catch (error) {
    console.error('Get my results error:', error.message);
    return res.status(500).json({ message: 'Failed to load results.' });
  }
};

// @desc    Get all personalized weak-topic recommendations (<50%) for student
// @route   GET /api/results/recommendations/my
// @access  Private (Student)
const getMyRecommendations = async (req, res) => {
  try {
    const recommendations = await Recommendation.find({ student: req.user._id })
      .populate('course', 'title')
      .sort({ createdAt: -1 });

    return res.status(200).json({ recommendations });
  } catch (error) {
    console.error('Get recommendations error:', error.message);
    return res.status(500).json({ message: 'Failed to load recommendations.' });
  }
};

module.exports = {
  startOrResumeAttempt,
  saveDraftAnswer,
  submitAttempt,
  getResultByAssessment,
  getMyResults,
  getMyRecommendations,
};
