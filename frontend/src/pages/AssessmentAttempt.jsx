import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { CatMascot, FoxMascot } from '../components/Mascot';
import ConfirmModal from '../components/ConfirmModal';
import CompletionCertificate from '../components/CompletionCertificate';
import { getSavedUser } from '../utils/auth';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const formatTime = (totalSeconds) => {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

function AssessmentAttempt() {
  const { assessmentId } = useParams();
  const navigate = useNavigate();

  const [assessment, setAssessment] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [selectedAnswers, setSelectedAnswers] = useState({}); // { questionId: optionIndex }
  const [expiresAt, setExpiresAt] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(null);

  const [resultData, setResultData] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [retakeInfo, setRetakeInfo] = useState(null);
  const [courseRestarted, setCourseRestarted] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isStartingRetake, setIsStartingRetake] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);

  const autoSubmittedRef = useRef(false);
  const startedRef = useRef(false);
  const savedUser = getSavedUser();
  const token = localStorage.getItem('token');
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const handleRetakeQuiz = async () => {
    setIsStartingRetake(true);
    setError('');
    setMessage('');
    try {
      const res = await axios.post(
        `${API_URL}/api/assessments/${assessmentId}/start`,
        { retake: true },
        authHeaders
      );
      setResultData(null);
      setRecommendations([]);
      setRetakeInfo(null);
      setCourseRestarted(false);
      setSelectedAnswers({});
      autoSubmittedRef.current = false;
      setAssessment(res.data.assessment);
      setQuestions(res.data.questions);
      setExpiresAt(res.data.attempt.expiresAt);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Cannot start retake right now.'
      );
      if (err.response?.data?.retakeInfo) {
        setRetakeInfo(err.response.data.retakeInfo);
      }
    } finally {
      setIsStartingRetake(false);
    }
  };

  const submitAssessment = useCallback(
    async (answersOverride = null) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      setError('');

      const answerSource = answersOverride || selectedAnswers;
      const formattedAnswers = Object.entries(answerSource).map(
        ([questionId, selectedOption]) => ({
          questionId,
          selectedOption: Number(selectedOption),
        })
      );

      try {
        const res = await axios.post(
          `${API_URL}/api/assessments/${assessmentId}/submit`,
          { answers: formattedAnswers },
          authHeaders
        );
        setResultData(res.data.result);
        setRecommendations(res.data.recommendations || []);
        setRetakeInfo(res.data.retakeInfo || null);
        setCourseRestarted(Boolean(res.data.courseRestarted));
        setMessage(res.data.message);
        setExpiresAt(null);
        setRemainingSeconds(null);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to submit assessment.');
      } finally {
        setIsSubmitting(false);
      }
    },
    [assessmentId, isSubmitting, selectedAnswers, token]
  );

  // Start or resume attempt (or load existing result if already submitted)
  useEffect(() => {
    // Prevent React StrictMode from firing /start twice simultaneously
    if (startedRef.current) return;
    startedRef.current = true;

    const init = async () => {
      setIsLoading(true);
      setError('');
      try {
        const res = await axios.post(
          `${API_URL}/api/assessments/${assessmentId}/start`,
          {},
          authHeaders
        );

        // If timer already expired while away, backend auto-graded it
        if (res.data.autoSubmitted) {
          setResultData(res.data.result);
          setRecommendations(res.data.recommendations || []);
          setRetakeInfo(res.data.retakeInfo || null);
          setCourseRestarted(Boolean(res.data.courseRestarted));
          setMessage(res.data.message);
          return;
        }

        setAssessment(res.data.assessment);
        setQuestions(res.data.questions);
        setExpiresAt(res.data.attempt.expiresAt);

        // Restore any previously auto-saved answers after a refresh
        const restored = {};
        for (const ans of res.data.attempt.answers || []) {
          restored[String(ans.questionId)] = ans.selectedOption;
        }
        setSelectedAnswers(restored);
      } catch (err) {
        const status = err.response?.status;
        if (status === 401) {
          navigate('/login/student');
          return;
        }

        // If already submitted, fetch & display the graded result cleanly
        if (
          status === 400 &&
          err.response?.data?.message?.toLowerCase().includes('already submitted')
        ) {
          try {
            const resultRes = await axios.get(
              `${API_URL}/api/results/assessment/${assessmentId}`,
              authHeaders
            );
            setAssessment(resultRes.data.assessment);
            setResultData(resultRes.data.result);
            setRecommendations(resultRes.data.recommendations || []);
            setRetakeInfo(resultRes.data.retakeInfo || null);
            return;
          } catch (rErr) {
            setError(rErr.response?.data?.message || 'Could not load result.');
            return;
          }
        }

        setError(err.response?.data?.message || 'Unable to start assessment.');
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [assessmentId, navigate, token]);

  // Persistent countdown timer calculated from MongoDB expiresAt
  useEffect(() => {
    if (!expiresAt || resultData) return;

    const tick = () => {
      const secsLeft = Math.floor(
        (new Date(expiresAt).getTime() - Date.now()) / 1000
      );
      setRemainingSeconds(Math.max(0, secsLeft));

      if (secsLeft <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitAssessment();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, resultData, submitAssessment]);

  const handleSelectOption = async (questionId, optionIndex) => {
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));

    // Auto-save to MongoDB so answers survive browser refresh
    try {
      await axios.patch(
        `${API_URL}/api/assessments/${assessmentId}/answer`,
        { questionId, selectedOption: optionIndex },
        authHeaders
      );
    } catch {
      // Non-blocking: final submit still sends all selectedAnswers
    }
  };

  if (isLoading) {
    return (
      <section className="auth-page">
        <div className="container">
          <div className="loading-mascot-wrap">
            <CatMascot mood="sleep" size={120} />
            <p>Preparing your assessment...</p>
          </div>
        </div>
      </section>
    );
  }

  const courseBackPath = assessment?.course?._id
    ? `/courses/${assessment.course._id}`
    : resultData?.course
      ? `/courses/${resultData.course}`
      : '/student/dashboard';

  // --- RESULT SCREEN ---
  if (resultData) {
    return (
      <section className="auth-page">
        <div className="container" style={{ maxWidth: '860px' }}>
          <Link to={courseBackPath} className="inline-back-link">
            &larr; Back to Course
          </Link>

          {message && <div className="success-message">{message}</div>}
          {error && <div className="error-banner">{error}</div>}

          {resultData.passed && (
            <div className="celebration-banner">
              <div>
                <h2>
                  {resultData.percentage >= 80
                    ? 'Mastered! Outstanding Score!'
                    : 'Great Job! You Passed!'}
                </h2>
                <p>
                  Awesome effort completing <strong>{assessment?.title}</strong> with{' '}
                  {resultData.percentage}%.
                  {retakeInfo?.reason === 'mastered' &&
                    ' No retake needed — you mastered this topic!'}
                </p>
              </div>
              <FoxMascot mood="trophy" size={110} />
            </div>
          )}

          {/* Auto-unlocked Printable Certificate when student PASSES Final Assessment */}
          {assessment?.type === 'final' && resultData.passed && (
            <CompletionCertificate
              studentName={savedUser?.name || 'Student'}
              courseTitle={assessment?.course?.title || 'Course'}
              courseCategory={assessment?.course?.category || ''}
              instructorName={assessment?.course?.instructor?.name || ''}
              scorePercentage={resultData.percentage}
              scoreFraction={`${resultData.score}/${resultData.totalQuestions}`}
              completedAt={resultData.submittedAt}
              resultId={resultData.id || resultData._id}
            />
          )}

          {/* Retake / Cooldown / Final Reset Status Box */}
          {retakeInfo && retakeInfo.reason !== 'not_attempted' && (
            <div
              className={`rule-status-banner rule-${retakeInfo.reason}`}
              style={{ marginBottom: '20px' }}
            >
              <div className="rule-status-content">
                <span className="rule-status-title">{retakeInfo.statusLabel}</span>
                <p>{retakeInfo.message}</p>
              </div>
              <div className="table-actions">
                {retakeInfo.canRetake ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={isStartingRetake}
                    onClick={handleRetakeQuiz}
                  >
                    {isStartingRetake
                      ? 'Starting...'
                      : assessment?.type === 'final'
                        ? 'Retry Final Assessment'
                        : 'Retake Quiz'}
                  </button>
                ) : (courseRestarted || retakeInfo.reason === 'final_failed_restart') ? (
                  <Link to={courseBackPath} className="btn btn-primary btn-sm">
                    Restart from Topic 1
                  </Link>
                ) : retakeInfo.reason === 'cooldown' ? (
                  <Link to={courseBackPath} className="btn btn-outline btn-sm">
                    Review Materials
                  </Link>
                ) : null}
              </div>
            </div>
          )}

          <div className="card course-hero-card">
            <div className="instructor-card-top">
              <div>
                <span className="section-label">Assessment Result</span>
                <h1>{assessment?.title || 'Assessment Summary'}</h1>
                <p className="mini-subtext" style={{ marginTop: '6px' }}>
                  Score: <strong>{resultData.score} / {resultData.totalQuestions}</strong>{' '}
                  &bull; Correct: <strong>{resultData.correctCount}</strong> &bull;
                  Wrong: <strong>{resultData.wrongCount}</strong>
                </p>
              </div>
              <div className="builder-header-actions">
                <span
                  className={`status-badge ${
                    resultData.passed ? 'status-active' : 'status-rejected'
                  }`}
                >
                  {resultData.passed ? 'PASSED' : 'NEEDS IMPROVEMENT'}
                </span>
                <strong style={{ fontSize: '2rem', color: 'var(--text-dark)' }}>
                  {resultData.percentage}%
                </strong>
              </div>
            </div>
          </div>

          {/* Topic-Wise Performance Breakdown */}
          {resultData.topicPerformance?.length > 0 && (
            <div className="card" style={{ marginBottom: '22px' }}>
              <h2 style={{ marginBottom: '16px' }}>Topic-Wise Performance</h2>
              <div className="instructor-list">
                {resultData.topicPerformance.map((tp) => (
                  <div key={tp.topic} className="topic-perf-row">
                    <div className="course-progress-header">
                      <strong>{tp.topic}</strong>
                      <span>
                        {tp.correct} / {tp.total} ({tp.percentage}%)
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${tp.percentage}%`,
                          background:
                            tp.percentage < 50
                              ? '#ef4444'
                              : 'linear-gradient(90deg, #10b981, #3b5bdb)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Personalized AI Feedback across ALL 3 score tiers (<50%, 50-79%, >=80%) */}
          {recommendations.length > 0 && (
            <div
              className={`card rec-card rec-card-${
                recommendations.some((r) => (r.tier || (r.percentage < 50 ? 'needs_review' : r.percentage >= 80 ? 'mastered' : 'improve')) === 'needs_review')
                  ? 'needs_review'
                  : recommendations.every((r) => (r.tier || (r.percentage >= 80 ? 'mastered' : 'improve')) === 'mastered')
                    ? 'mastered'
                    : 'improve'
              }`}
              style={{ marginBottom: '22px' }}
            >
              <h2 className="rec-card-heading" style={{ marginBottom: '12px' }}>
                {recommendations.some((r) => (r.tier || (r.percentage < 50 ? 'needs_review' : 'improve')) === 'needs_review')
                  ? 'Personalized Learning Recommendations'
                  : recommendations.every((r) => (r.tier || (r.percentage >= 80 ? 'mastered' : 'improve')) === 'mastered')
                    ? 'Keep Going — AI Mastery Praise!'
                    : 'Smart Tips to Reach 80%+ Mastery'}
              </h2>
              <div className="instructor-list">
                {recommendations.map((rec, idx) => {
                  const recTier =
                    rec.tier ||
                    (rec.percentage >= 80
                      ? 'mastered'
                      : rec.percentage >= 50
                        ? 'improve'
                        : 'needs_review');
                  return (
                    <div key={rec._id || idx} className={`rec-item rec-item-${recTier}`}>
                      <div className="rec-item-head">
                        <strong>
                          {rec.topic} ({rec.percentage}%)
                        </strong>
                        <span className={`rec-tier-pill tier-${recTier}`}>
                          {recTier === 'mastered'
                            ? 'MASTERED'
                            : recTier === 'improve'
                              ? 'TIP TO REACH 80%+'
                              : 'NEEDS REVIEW'}
                        </span>
                      </div>
                      <p style={{ marginTop: '6px' }}>{rec.message}</p>
                    </div>
                  );
                })}
              </div>
              <Link
                to={courseBackPath}
                className="btn btn-primary btn-sm"
                style={{ marginTop: '14px' }}
              >
                {recommendations.every((r) => (r.tier || (r.percentage >= 80 ? 'mastered' : 'improve')) === 'mastered')
                  ? 'Continue to Next Topic →'
                  : 'Review Course Materials'}
              </Link>
            </div>
          )}

          {/* Question-by-Question Review (only if Instructor released results) */}
          {resultData.resultReleased !== false && resultData.answers?.length > 0 && (
            <>
              <h2 className="dashboard-section-heading">Answer Review</h2>
              <div className="instructor-list">
                {resultData.answers.map((ans, index) => (
                  <article key={ans.questionId || index} className="card question-card">
                    <div className="topic-header">
                      <span className="skill-tag">{ans.topic}</span>
                      <span
                        className={`status-badge ${
                          ans.isCorrect ? 'status-active' : 'status-rejected'
                        }`}
                      >
                        {ans.isCorrect ? 'CORRECT' : 'WRONG'}
                      </span>
                    </div>
                    <h3>
                      Q{index + 1}. {ans.question}
                    </h3>
                    <div className="option-grid">
                      {(ans.options || []).map((opt, idx) => {
                        const isRight = idx === ans.correctAnswer;
                        const isSelected = idx === ans.selectedOption;
                        let className = 'option-item';
                        if (isRight) className += ' correct';
                        else if (isSelected && !isRight) className += ' wrong';

                        return (
                          <div key={idx} className={className}>
                            <strong>{OPTION_LETTERS[idx]}.</strong> {opt}
                            {isRight && (
                              <span className="correct-tag"> &#10003; Correct</span>
                            )}
                            {isSelected && !isRight && (
                              <span className="wrong-tag"> (Your choice)</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    );
  }

  // --- ERROR / LOCKED STATE ---
  if (error && !assessment) {
    return (
      <section className="auth-page">
        <div className="container" style={{ maxWidth: '640px' }}>
          <div className="error-banner">{error}</div>
          <Link to="/student/dashboard" className="btn btn-secondary">
            &larr; Back to Dashboard
          </Link>
        </div>
      </section>
    );
  }

  const answeredCount = Object.keys(selectedAnswers).length;
  const isUrgent = remainingSeconds !== null && remainingSeconds <= 60;

  // --- ACTIVE ATTEMPT SCREEN ---
  return (
    <section className="auth-page">
      <div className="container" style={{ maxWidth: '860px' }}>
        <div className="card quiz-topbar">
          <div>
            <span className="section-label">
              {assessment?.type === 'final'
                ? 'Final Assessment'
                : assessment?.type === 'general'
                  ? 'General Quiz'
                  : 'Topic Quiz'}
            </span>
            <h1 style={{ fontSize: '1.5rem' }}>{assessment?.title}</h1>
            <p className="mini-subtext">
              Answered: {answeredCount} / {questions.length} &bull; Timer continues
              even if you refresh this page.
              {assessment?.type === 'final'
                ? ' • Final Assessment: 1 attempt per course completion.'
                : assessment?.type === 'general'
                  ? ' • General Quiz: <50% = 10h review wait, 50–79% = retry anytime, 80%+ = mastered.'
                  : ' • Topic Quiz: <50% = 10h review wait, 50–79% = retry anytime, 80%+ = mastered.'}
            </p>
          </div>
          <div className={`timer-pill ${isUrgent ? 'urgent' : ''}`}>
            Time Left: {remainingSeconds !== null ? formatTime(remainingSeconds) : '--:--'}
          </div>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div className="instructor-list">
          {questions.map((q, index) => {
            const chosen = selectedAnswers[q.id];
            return (
              <article key={q.id} className="card question-card">
                <div className="topic-header">
                  <span className="skill-tag">{q.topic}</span>
                  <span className="level-badge">{q.difficulty}</span>
                </div>
                <h3>
                  Q{index + 1}. {q.question}
                </h3>
                <div className="option-grid">
                  {q.options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`quiz-option-btn ${chosen === idx ? 'selected' : ''}`}
                      onClick={() => handleSelectOption(q.id, idx)}
                    >
                      <strong>{OPTION_LETTERS[idx]}.</strong> {opt}
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>

        <div style={{ marginTop: '24px', textAlign: 'right' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={isSubmitting}
            onClick={() => setShowSubmitConfirm(true)}
          >
            {isSubmitting ? 'Submitting...' : 'Submit Assessment'}
          </button>
        </div>
      </div>

      <ConfirmModal
        open={showSubmitConfirm}
        title="Submit Assessment?"
        message={`You have answered ${answeredCount} out of ${questions.length} questions. Submit now to see your score and AI feedback?`}
        confirmText="Submit Now"
        cancelText="Keep Reviewing"
        variant="primary"
        onConfirm={() => {
          setShowSubmitConfirm(false);
          submitAssessment();
        }}
        onCancel={() => setShowSubmitConfirm(false)}
      />
    </section>
  );
}

export default AssessmentAttempt;
