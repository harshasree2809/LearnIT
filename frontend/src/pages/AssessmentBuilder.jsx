import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import ConfirmModal from '../components/ConfirmModal';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const emptyQuestionForm = {
  question: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctAnswer: 0,
  topicRef: '',
  difficulty: 'Medium',
};

function AssessmentBuilder() {
  const { assessmentId } = useParams();
  const navigate = useNavigate();

  const [assessment, setAssessment] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [courseTopics, setCourseTopics] = useState([]);
  const [questionForm, setQuestionForm] = useState(emptyQuestionForm);
  const [editingQuestionId, setEditingQuestionId] = useState(null);
  const [activePanel, setActivePanel] = useState('ai'); // 'ai' | 'manual' | 'none'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'approved' | 'rejected'

  // AI generator form
  const [aiForm, setAiForm] = useState({
    topicRef: '',
    customPrompt: '',
    difficulty: 'Medium',
    count: 5,
    useMaterials: true,
  });
  const [isGenerating, setIsGenerating] = useState(false);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [confirmState, setConfirmState] = useState(null);
  const [busyQuestionId, setBusyQuestionId] = useState(null);

  const token = localStorage.getItem('token');
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const loadAssessment = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    setError('');
    try {
      const res = await axios.get(
        `${API_URL}/api/assessments/${assessmentId}`,
        authHeaders
      );
      setAssessment(res.data.assessment);
      setQuestions(res.data.questions);
      setCourseTopics(res.data.courseTopics || []);

      const defaultTopicId = res.data.assessment.topic?._id || '';
      const isGeneral = res.data.assessment.type === 'general';
      if (defaultTopicId) {
        setQuestionForm((prev) => ({
          ...prev,
          topicRef: prev.topicRef || defaultTopicId,
        }));
      }
      setAiForm((prev) => ({
        ...prev,
        topicRef: prev.topicRef || defaultTopicId,
        customPrompt: prev.customPrompt || res.data.assessment.customPrompt || '',
        useMaterials: isGeneral ? false : prev.useMaterials,
      }));
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'Unable to load assessment.');
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [assessmentId, navigate, token]);

  useEffect(() => {
    loadAssessment();
  }, [loadAssessment]);

  const handleTogglePublish = async () => {
    setMessage('');
    setError('');
    try {
      const res = await axios.patch(
        `${API_URL}/api/assessments/${assessmentId}/publish`,
        {},
        authHeaders
      );
      setMessage(res.data.message);
      if (res.data.assessment) {
        setAssessment((prev) =>
          prev ? { ...prev, published: res.data.assessment.published } : prev
        );
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update publish status.');
    }
  };

  // --- Step 2: Generate AI Questions (saved as status = "pending") ---
  const handleGenerateAI = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');
    setIsGenerating(true);

    try {
      const res = await axios.post(
        `${API_URL}/api/assessments/${assessmentId}/questions/generate-ai`,
        {
          topicRef: aiForm.topicRef || null,
          customPrompt: aiForm.customPrompt || '',
          difficulty: aiForm.difficulty,
          count: Number(aiForm.count) || 5,
          useMaterials: aiForm.useMaterials,
        },
        authHeaders
      );
      setMessage(res.data.message);
      if (Array.isArray(res.data.questions)) {
        const added = res.data.questions.map((q) => ({
          ...q,
          id: q.id || q._id,
        }));
        setQuestions((prev) => [...prev, ...added]);
      } else {
        loadAssessment({ silent: true });
      }
      setStatusFilter('pending'); // Jump straight to the Review Queue!
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'AI question generation failed. Please try again.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // --- Step 3: Approve / Reject AI Questions (updates in place — zero refresh!) ---
  const handleQuestionStatus = async (questionId, nextStatus) => {
    setMessage('');
    setError('');
    setBusyQuestionId(questionId);
    try {
      const res = await axios.patch(
        `${API_URL}/api/questions/${questionId}`,
        { status: nextStatus },
        authHeaders
      );
      const updated = res.data?.question;
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId
            ? updated
              ? { ...q, ...updated, id: updated.id || updated._id || q.id }
              : { ...q, status: nextStatus }
            : q
        )
      );
      setMessage(
        nextStatus === 'approved'
          ? 'Question approved! It can now appear in the published assessment.'
          : 'Question rejected. It will not be shown to students.'
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update question status.');
    } finally {
      setBusyQuestionId(null);
    }
  };

  const resetForm = () => {
    setEditingQuestionId(null);
    setQuestionForm({
      ...emptyQuestionForm,
      topicRef: assessment?.topic?._id || '',
    });
  };

  const handleSaveQuestion = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    const options = [
      questionForm.optionA.trim(),
      questionForm.optionB.trim(),
      questionForm.optionC.trim(),
      questionForm.optionD.trim(),
    ];

    if (!questionForm.question.trim() || options.some((o) => !o)) {
      setError('Please enter the question text and all 4 options.');
      return;
    }

    const payload = {
      question: questionForm.question.trim(),
      options,
      correctAnswer: Number(questionForm.correctAnswer),
      topicRef: questionForm.topicRef || null,
      difficulty: questionForm.difficulty,
    };

    try {
      if (editingQuestionId) {
        const res = await axios.patch(
          `${API_URL}/api/questions/${editingQuestionId}`,
          payload,
          authHeaders
        );
        const updated = res.data?.question;
        if (updated) {
          setQuestions((prev) =>
            prev.map((q) =>
              q.id === editingQuestionId
                ? { ...q, ...updated, id: updated.id || updated._id || q.id }
                : q
            )
          );
        }
        setMessage('Question updated!');
      } else {
        const res = await axios.post(
          `${API_URL}/api/assessments/${assessmentId}/questions/manual`,
          payload,
          authHeaders
        );
        if (res.data?.question) {
          const created = res.data.question;
          setQuestions((prev) => [
            ...prev,
            { ...created, id: created.id || created._id },
          ]);
        }
        setMessage('Manual question added and approved!');
      }
      resetForm();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save question.');
    }
  };

  const handleEditQuestion = (q) => {
    setEditingQuestionId(q.id);
    setActivePanel('manual');
    setQuestionForm({
      question: q.question,
      optionA: q.options[0] || '',
      optionB: q.options[1] || '',
      optionC: q.options[2] || '',
      optionD: q.options[3] || '',
      correctAnswer: q.correctAnswer,
      topicRef: q.topicRef || '',
      difficulty: q.difficulty || 'Medium',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApproveAll = () => {
    setConfirmState({
      title: `Approve All ${pendingCount} Pending Questions?`,
      message:
        'All pending AI-generated questions will be marked as APPROVED and ready for students once this assessment is published.',
      confirmText: `Approve All (${pendingCount})`,
      variant: 'primary',
      onConfirm: async () => {
        setConfirmState(null);
        setMessage('');
        setError('');
        try {
          const res = await axios.patch(
            `${API_URL}/api/assessments/${assessmentId}/questions/approve-all`,
            {},
            authHeaders
          );
          setQuestions((prev) =>
            prev.map((q) =>
              q.status === 'pending' ? { ...q, status: 'approved' } : q
            )
          );
          setMessage(res.data.message);
          setStatusFilter('approved');
        } catch (err) {
          setError(
            err.response?.data?.message || 'Failed to approve all questions.'
          );
        }
      },
    });
  };

  const handleDeleteQuestion = (qId) => {
    setConfirmState({
      title: 'Delete Question?',
      message: 'Remove this question permanently from the assessment?',
      confirmText: 'Delete Question',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        setMessage('');
        setError('');
        setBusyQuestionId(qId);
        try {
          await axios.delete(`${API_URL}/api/questions/${qId}`, authHeaders);
          setQuestions((prev) => prev.filter((q) => q.id !== qId));
          setMessage('Question deleted.');
        } catch (err) {
          setError(err.response?.data?.message || 'Failed to delete question.');
        } finally {
          setBusyQuestionId(null);
        }
      },
    });
  };

  if (isLoading) {
    return (
      <section className="auth-page">
        <div className="container">
          <p className="empty-state">Loading assessment builder...</p>
        </div>
      </section>
    );
  }

  if (!assessment) {
    return (
      <section className="auth-page">
        <div className="container">
          <div className="error-banner">{error || 'Assessment not found.'}</div>
          <Link to="/instructor/dashboard" className="btn btn-secondary">
            &larr; Back to Dashboard
          </Link>
        </div>
      </section>
    );
  }

  const approvedCount = questions.filter((q) => q.status === 'approved').length;
  const pendingCount = questions.filter((q) => q.status === 'pending').length;
  const rejectedCount = questions.filter((q) => q.status === 'rejected').length;

  const filteredQuestions =
    statusFilter === 'all'
      ? questions
      : questions.filter((q) => q.status === statusFilter);

  return (
    <section className="auth-page">
      <div className="container">
        <Link
          to={`/courses/${assessment.course?._id}`}
          className="inline-back-link"
        >
          &larr; Back to {assessment.course?.title || 'Course'}
        </Link>

        {/* Assessment Header */}
        <div className="card course-hero-card">
          <div className="instructor-card-top">
            <div>
              <span className="section-label">
                {assessment.type === 'final'
                  ? 'Final Assessment'
                  : assessment.type === 'general'
                    ? 'General Quiz • Custom Topics'
                    : `Topic Quiz • ${assessment.topic?.title || 'Topic'}`}
              </span>
              <h1>{assessment.title}</h1>
              <p className="mini-subtext" style={{ marginTop: '6px' }}>
                Duration: <strong>{assessment.durationMinutes} mins</strong> &bull;
                Passing Marks: <strong>{assessment.passingMarks}%</strong> &bull;{' '}
                <strong>{approvedCount}</strong> approved &bull;{' '}
                <strong>{pendingCount}</strong> pending review
              </p>
            </div>

            <div className="builder-header-actions">
              <span
                className={`status-badge ${
                  assessment.published ? 'status-published' : 'status-draft'
                }`}
              >
                {assessment.published ? 'PUBLISHED' : 'DRAFT'}
              </span>
              <button
                type="button"
                className={
                  assessment.published
                    ? 'btn btn-secondary btn-sm'
                    : 'btn btn-primary btn-sm'
                }
                onClick={handleTogglePublish}
              >
                {assessment.published ? 'Move to Draft' : 'Publish Assessment'}
              </button>
            </div>
          </div>

          <div className="builder-steps">
            <button
              type="button"
              className={`btn btn-sm ${
                activePanel === 'ai' ? 'btn-primary' : 'btn-outline'
              }`}
              onClick={() => setActivePanel(activePanel === 'ai' ? 'none' : 'ai')}
            >
              Generate with AI
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                activePanel === 'manual' ? 'btn-primary' : 'btn-outline'
              }`}
              onClick={() => {
                resetForm();
                setActivePanel(activePanel === 'manual' ? 'none' : 'manual');
              }}
            >
              + Add Question Manually
            </button>
          </div>
        </div>

        {message && <div className="success-message">{message}</div>}
        {error && <div className="error-banner">{error}</div>}

        {/* Step 2: AI Question Generator Panel */}
        {activePanel === 'ai' && (
          <div className="card create-course-card">
            <h2 style={{ marginBottom: '6px' }}>Generate Questions with AI</h2>
            <p className="mini-subtext" style={{ marginBottom: '16px' }}>
              AI-generated questions are always saved as{' '}
              <strong>PENDING</strong> so you can review, edit, approve, or reject
              them before publishing.
            </p>
            <form onSubmit={handleGenerateAI}>
              <div className="form-grid-3">
                <div className="form-group">
                  <label htmlFor="ai-topic">Topic Context</label>
                  <select
                    id="ai-topic"
                    className="form-input"
                    value={aiForm.topicRef}
                    onChange={(e) =>
                      setAiForm({ ...aiForm, topicRef: e.target.value })
                    }
                  >
                    <option value="">
                      {assessment.type === 'general'
                        ? 'Custom Matter / General Scope'
                        : 'All Course Topics'}
                    </option>
                    {courseTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.order}. {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="ai-diff">Difficulty</label>
                  <select
                    id="ai-diff"
                    className="form-input"
                    value={aiForm.difficulty}
                    onChange={(e) =>
                      setAiForm({ ...aiForm, difficulty: e.target.value })
                    }
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="ai-count">Number of Questions</label>
                  <input
                    id="ai-count"
                    type="number"
                    min="1"
                    max="50"
                    className="form-input"
                    value={aiForm.count}
                    onChange={(e) =>
                      setAiForm({ ...aiForm, count: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="ai-custom-prompt">
                  {assessment.type === 'general'
                    ? 'Custom Topics / Matter (for General Quiz)'
                    : 'Extra Custom Topics / Matter (Optional)'}
                </label>
                <textarea
                  id="ai-custom-prompt"
                  rows={3}
                  className="form-input"
                  placeholder="e.g. Frontend fundamentals including HTML semantic tags, CSS Flexbox, JavaScript closures, and basic React concepts..."
                  value={aiForm.customPrompt}
                  onChange={(e) =>
                    setAiForm({ ...aiForm, customPrompt: e.target.value })
                  }
                />
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.9rem',
                  color: 'var(--text-body)',
                  marginBottom: '16px',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={aiForm.useMaterials}
                  onChange={(e) =>
                    setAiForm({ ...aiForm, useMaterials: e.target.checked })
                  }
                />
                {assessment.type === 'general'
                  ? 'Also include course learning material notes/descriptions'
                  : 'Include learning material notes/descriptions for better questions'}
              </label>

              <div>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={isGenerating}
                >
                  {isGenerating
                    ? 'Generating with Gemini AI...'
                    : `Generate ${aiForm.count} Pending Questions`}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Manual Question Form */}
        {activePanel === 'manual' && (
          <div className="card create-course-card">
            <h2 style={{ marginBottom: '14px' }}>
              {editingQuestionId ? 'Edit Question' : 'Add Question Manually'}
            </h2>
            <form onSubmit={handleSaveQuestion}>
              <div className="form-group">
                <label htmlFor="q-text">Question *</label>
                <textarea
                  id="q-text"
                  rows="2"
                  className="form-input form-textarea"
                  placeholder="e.g. Which loop is guaranteed to execute at least once?"
                  value={questionForm.question}
                  onChange={(e) =>
                    setQuestionForm({ ...questionForm, question: e.target.value })
                  }
                />
              </div>

              <div className="form-grid-2">
                {OPTION_LETTERS.map((letter) => {
                  const key = `option${letter}`;
                  return (
                    <div key={letter} className="form-group">
                      <label htmlFor={key}>Option {letter} *</label>
                      <input
                        id={key}
                        type="text"
                        className="form-input"
                        placeholder={`Enter option ${letter}`}
                        value={questionForm[key]}
                        onChange={(e) =>
                          setQuestionForm({
                            ...questionForm,
                            [key]: e.target.value,
                          })
                        }
                      />
                    </div>
                  );
                })}
              </div>

              <div className="form-grid-3">
                <div className="form-group">
                  <label htmlFor="q-correct">Correct Answer *</label>
                  <select
                    id="q-correct"
                    className="form-input"
                    value={questionForm.correctAnswer}
                    onChange={(e) =>
                      setQuestionForm({
                        ...questionForm,
                        correctAnswer: Number(e.target.value),
                      })
                    }
                  >
                    {OPTION_LETTERS.map((letter, idx) => (
                      <option key={letter} value={idx}>
                        Option {letter}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="q-diff">Difficulty</label>
                  <select
                    id="q-diff"
                    className="form-input"
                    value={questionForm.difficulty}
                    onChange={(e) =>
                      setQuestionForm({
                        ...questionForm,
                        difficulty: e.target.value,
                      })
                    }
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="q-topic">Topic</label>
                  <select
                    id="q-topic"
                    className="form-input"
                    value={questionForm.topicRef}
                    onChange={(e) =>
                      setQuestionForm({
                        ...questionForm,
                        topicRef: e.target.value,
                      })
                    }
                  >
                    <option value="">General</option>
                    {courseTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.order}. {t.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="table-actions">
                <button type="submit" className="btn btn-primary btn-sm">
                  {editingQuestionId ? 'Save Question' : '+ Add Question'}
                </button>
                {editingQuestionId && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={resetForm}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* Filter Tabs (Review Queue!) */}
        <div
          className="page-header-row"
          style={{ marginTop: '24px', marginBottom: '12px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <h2 className="dashboard-section-heading" style={{ margin: 0 }}>
              Questions ({filteredQuestions.length})
            </h2>
            {pendingCount > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleApproveAll}
              >
                &#10003; Approve All ({pendingCount})
              </button>
            )}
          </div>
          <div className="filter-tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`filter-tab ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All ({questions.length})
            </button>
            <button
              type="button"
              className={`filter-tab ${statusFilter === 'pending' ? 'active' : ''}`}
              onClick={() => setStatusFilter('pending')}
            >
              Pending Review ({pendingCount})
            </button>
            <button
              type="button"
              className={`filter-tab ${statusFilter === 'approved' ? 'active' : ''}`}
              onClick={() => setStatusFilter('approved')}
            >
              Approved ({approvedCount})
            </button>
            <button
              type="button"
              className={`filter-tab ${statusFilter === 'rejected' ? 'active' : ''}`}
              onClick={() => setStatusFilter('rejected')}
            >
              Rejected ({rejectedCount})
            </button>
          </div>
        </div>

        {pendingCount > 0 && statusFilter !== 'pending' && (
          <div className="info-banner">
            You have <strong>{pendingCount}</strong> AI-generated{' '}
            {pendingCount === 1 ? 'question' : 'questions'} waiting for review.
            Only <strong>approved</strong> questions are shown to students.
          </div>
        )}

        {filteredQuestions.length === 0 ? (
          <div className="card empty-state-card">
            <p>No questions in this view yet.</p>
          </div>
        ) : (
          <div className="instructor-list">
            {filteredQuestions.map((q, index) => (
              <article
                key={q.id}
                className="card question-card"
                style={{
                  opacity: busyQuestionId === q.id ? 0.65 : 1,
                  transition: 'opacity 0.18s ease',
                }}
              >
                <div className="instructor-card-top">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="topic-header" style={{ marginBottom: '8px' }}>
                      <span className="skill-tag">{q.topic}</span>
                      <span className="level-badge">{q.difficulty}</span>
                      <span className="level-badge">{q.source.toUpperCase()}</span>
                      <span
                        className={`status-badge status-${
                          q.status === 'approved' ? 'active' : q.status
                        }`}
                      >
                        {q.status.toUpperCase()}
                      </span>
                    </div>
                    <h3>
                      Q{index + 1}. {q.question}
                    </h3>
                  </div>

                  <div className="table-actions">
                    {q.status !== 'approved' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busyQuestionId === q.id}
                        onClick={() => handleQuestionStatus(q.id, 'approved')}
                      >
                        Approve
                      </button>
                    )}
                    {q.status !== 'rejected' && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={busyQuestionId === q.id}
                        onClick={() => handleQuestionStatus(q.id, 'rejected')}
                      >
                        Reject
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyQuestionId === q.id}
                      onClick={() => handleEditQuestion(q)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busyQuestionId === q.id}
                      onClick={() => handleDeleteQuestion(q.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="option-grid">
                  {q.options.map((opt, idx) => (
                    <div
                      key={idx}
                      className={`option-item ${
                        q.correctAnswer === idx ? 'correct' : ''
                      }`}
                    >
                      <strong>{OPTION_LETTERS[idx]}.</strong> {opt}
                      {q.correctAnswer === idx && (
                        <span className="correct-tag"> &#10003; Correct</span>
                      )}
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmText={confirmState?.confirmText}
        variant={confirmState?.variant}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </section>
  );
}

export default AssessmentBuilder;
