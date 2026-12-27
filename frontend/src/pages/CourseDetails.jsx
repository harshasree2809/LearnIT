import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { downloadCsv } from '../utils/exportCsv';
import { getSavedUser } from '../utils/auth';
import ConfirmModal from '../components/ConfirmModal';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const typeLabels = {
  pdf: 'PDF',
  video: 'VIDEO',
  link: 'LINK',
  text: 'TEXT',
};

function CourseDetails() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [topics, setTopics] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [classAnalytics, setClassAnalytics] = useState({
    summary: {
      enrolledCount: 0,
      averageProgress: 0,
      averageScore: 0,
      totalSubmissions: 0,
    },
    topicPerformance: [],
    studentPerformance: [],
  });
  const [studentSearch, setStudentSearch] = useState('');
  const [confirmState, setConfirmState] = useState(null);
  const [showAssessmentForm, setShowAssessmentForm] = useState(false);
  const [assessmentForm, setAssessmentForm] = useState({
    title: '',
    type: 'topic',
    topicId: '',
    customPrompt: '',
    durationMinutes: 15,
    passingMarks: 50,
  });
  const [progress, setProgress] = useState({
    completedTopics: [],
    completedCount: 0,
    totalTopics: 0,
    overallPercentage: 0,
    allTopicsCompleted: false,
  });
  const [materialsBlockedMsg, setMaterialsBlockedMsg] = useState('');

  // Simple inline Add/Edit Topic form state
  const [showAddTopic, setShowAddTopic] = useState(false);
  const [editingTopicId, setEditingTopicId] = useState(null);
  const [topicForm, setTopicForm] = useState({
    title: '',
    description: '',
    estimatedTime: '15 mins',
  });

  // Inline "+ Add Material" form opened inside a topic OR "course" for whole-course resources
  const [addingMaterialTopicId, setAddingMaterialTopicId] = useState(null);
  const [expandedTextIds, setExpandedTextIds] = useState({});
  const [expandedTopicIds, setExpandedTopicIds] = useState({});
  const [materialForm, setMaterialForm] = useState({
    title: '',
    type: 'video',
    contentUrl: '',
    contentText: '',
    description: '',
  });

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const token = localStorage.getItem('token');
  const savedUser = getSavedUser();
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const hasLoadedRef = useRef(false);

  const loadCoursePage = useCallback(async () => {
    if (!hasLoadedRef.current) setIsLoading(true);
    setError('');
    setMaterialsBlockedMsg('');
    try {
      const [courseRes, topicsRes] = await Promise.all([
        axios.get(`${API_URL}/api/courses/${courseId}`, authHeaders),
        axios.get(`${API_URL}/api/courses/${courseId}/topics`, authHeaders),
      ]);

      const loadedCourse = courseRes.data.course;
      const loadedTopics = topicsRes.data.topics;
      setCourse(loadedCourse);
      setTopics(loadedTopics);

      // Expand only the first topic by default so long courses stay compact
      if (loadedTopics.length > 0) {
        setExpandedTopicIds((prev) =>
          Object.keys(prev).length > 0 ? prev : { [loadedTopics[0].id]: true }
        );
      }

      try {
        const matRes = await axios.get(
          `${API_URL}/api/courses/${courseId}/materials`,
          authHeaders
        );
        setMaterials(matRes.data.materials);
      } catch (matErr) {
        if (matErr.response?.status === 403) {
          setMaterials([]);
          setMaterialsBlockedMsg(matErr.response.data.message);
        }
      }

      if (loadedCourse.canManage) {
        const analyticsRes = await axios.get(
          `${API_URL}/api/analytics/course/${courseId}`,
          authHeaders
        );
        setClassAnalytics(analyticsRes.data);
      }

      if (savedUser?.role === 'student' && loadedCourse.isEnrolled) {
        const progRes = await axios.get(
          `${API_URL}/api/courses/${courseId}/progress`,
          authHeaders
        );
        setProgress(progRes.data.progress);
      }

      // Load assessments for Owner Instructor, Admin, or Enrolled Student
      if (loadedCourse.canManage || loadedCourse.isEnrolled) {
        const assessRes = await axios.get(
          `${API_URL}/api/assessments/course/${courseId}`,
          authHeaders
        );
        setAssessments(assessRes.data.assessments);
      } else {
        setAssessments([]);
      }
    } catch (err) {
      if (err.response?.status === 401) {
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'Unable to load course.');
    } finally {
      hasLoadedRef.current = true;
      setIsLoading(false);
    }
  }, [courseId, navigate, token]);

  useEffect(() => {
    loadCoursePage();
  }, [loadCoursePage]);

  // --- One-click Publish / Move to Draft right inside the builder ---
  const handleTogglePublish = async () => {
    setMessage('');
    setError('');
    const nextStatus = course.status === 'published' ? 'draft' : 'published';
    try {
      await axios.patch(
        `${API_URL}/api/courses/${courseId}`,
        { status: nextStatus },
        authHeaders
      );
      setMessage(
        nextStatus === 'published'
          ? 'Course published! Students can now discover and enroll in it.'
          : 'Course moved back to draft.'
      );
      loadCoursePage();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update course status.');
    }
  };

  const handleEnroll = async () => {
    setMessage('');
    setError('');
    try {
      const res = await axios.post(
        `${API_URL}/api/courses/${courseId}/enroll`,
        {},
        authHeaders
      );
      setMessage(res.data.message);
      loadCoursePage();
    } catch (err) {
      setError(err.response?.data?.message || 'Enrollment failed.');
    }
  };

  // --- Topic handlers ---
  const resetTopicForm = () => {
    setShowAddTopic(false);
    setEditingTopicId(null);
    setTopicForm({ title: '', description: '', estimatedTime: '15 mins' });
  };

  const handleSaveTopic = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');
    if (!topicForm.title.trim()) {
      setError('Topic title is required.');
      return;
    }

    try {
      if (editingTopicId) {
        await axios.patch(
          `${API_URL}/api/courses/${courseId}/topics/${editingTopicId}`,
          topicForm,
          authHeaders
        );
        setMessage('Topic updated.');
      } else {
        await axios.post(
          `${API_URL}/api/courses/${courseId}/topics`,
          { ...topicForm, status: 'published' },
          authHeaders
        );
        setMessage('Topic added! Click "+ Add Material" inside it to add content.');
      }
      resetTopicForm();
      loadCoursePage();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save topic.');
    }
  };

  const handleStartEditTopic = (topic) => {
    setShowAddTopic(false);
    setEditingTopicId(topic.id);
    setTopicForm({
      title: topic.title,
      description: topic.description || '',
      estimatedTime: topic.estimatedTime || '15 mins',
    });
  };

  const handleMoveTopic = async (topicId, direction) => {
    try {
      const res = await axios.patch(
        `${API_URL}/api/courses/${courseId}/topics/${topicId}/move`,
        { direction },
        authHeaders
      );
      setTopics(res.data.topics);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reorder topic.');
    }
  };

  const handleDeleteTopic = (topic) => {
    setConfirmState({
      title: 'Delete Topic?',
      message: `Delete "${topic.title}" and all materials inside it? This cannot be undone.`,
      confirmText: 'Delete Topic',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        setMessage('');
        setError('');
        try {
          await axios.delete(
            `${API_URL}/api/courses/${courseId}/topics/${topic.id}`,
            authHeaders
          );
          setMessage('Topic deleted.');
          loadCoursePage();
        } catch (err) {
          setError(err.response?.data?.message || 'Failed to delete topic.');
        }
      },
    });
  };

  // --- Inline per-topic Material handlers ---
  const toggleTopicExpand = (topicId) => {
    setExpandedTopicIds((prev) => ({ ...prev, [topicId]: !prev[topicId] }));
  };

  const toggleTextExpand = (materialId) => {
    setExpandedTextIds((prev) => ({ ...prev, [materialId]: !prev[materialId] }));
  };

  const openMaterialForm = (topicId) => {
    const isOpening = addingMaterialTopicId !== topicId;
    setAddingMaterialTopicId(isOpening ? topicId : null);
    if (isOpening && topicId !== 'course') {
      setExpandedTopicIds((prev) => ({ ...prev, [topicId]: true }));
    }
    setMaterialForm({
      title: '',
      type: 'video',
      contentUrl: '',
      contentText: '',
      description: '',
    });
  };

  const handleAddMaterial = async (event, topicId) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!materialForm.title.trim()) {
      setError('Material title is required.');
      return;
    }

    const isCourseWide = topicId === 'course';

    try {
      await axios.post(
        `${API_URL}/api/courses/${courseId}/materials`,
        {
          ...materialForm,
          topicRef: isCourseWide ? null : topicId,
          topic: isCourseWide ? 'Additional Resource' : undefined,
        },
        authHeaders
      );
      setMessage(
        isCourseWide
          ? 'Additional course resource added!'
          : 'Material added to topic!'
      );
      setAddingMaterialTopicId(null);
      setMaterialForm({
        title: '',
        type: 'video',
        contentUrl: '',
        contentText: '',
        description: '',
      });
      loadCoursePage();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add material.');
    }
  };

  const handleToggleTopicComplete = async (topicId) => {
    setMessage('');
    setError('');
    try {
      const res = await axios.post(
        `${API_URL}/api/courses/${courseId}/topics/${topicId}/complete`,
        {},
        authHeaders
      );
      setProgress(res.data.progress);
      setMessage(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update progress.');
    }
  };

  const handleCreateAssessment = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!assessmentForm.title.trim()) {
      setError('Assessment title is required.');
      return;
    }

    if (assessmentForm.type === 'topic' && !assessmentForm.topicId) {
      setError('Please choose a topic for this Topic Quiz.');
      return;
    }

    try {
      const res = await axios.post(
        `${API_URL}/api/assessments`,
        {
          courseId,
          ...assessmentForm,
        },
        authHeaders
      );
      setShowAssessmentForm(false);
      navigate(`/assessments/${res.data.assessment.id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create assessment.');
    }
  };

  const handleDeleteAssessment = (assessment) => {
    setConfirmState({
      title: 'Delete Assessment?',
      message: `Delete "${assessment.title}" and its questions and results? This cannot be undone.`,
      confirmText: 'Delete Assessment',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        setMessage('');
        setError('');
        try {
          await axios.delete(
            `${API_URL}/api/assessments/${assessment.id}`,
            authHeaders
          );
          setMessage('Assessment deleted.');
          loadCoursePage();
        } catch (err) {
          setError(err.response?.data?.message || 'Failed to delete assessment.');
        }
      },
    });
  };

  const handleDeleteMaterial = async (materialId) => {
    setMessage('');
    setError('');
    try {
      await axios.delete(
        `${API_URL}/api/courses/${courseId}/materials/${materialId}`,
        authHeaders
      );
      setMessage('Material removed.');
      loadCoursePage();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete material.');
    }
  };

  const dashboardPath =
    savedUser?.role === 'admin'
      ? '/admin/dashboard'
      : savedUser?.role === 'instructor'
        ? '/instructor/dashboard'
        : '/student/dashboard';

  if (isLoading) {
    return (
      <section className="auth-page">
        <div className="container">
          <p className="empty-state">Loading course...</p>
        </div>
      </section>
    );
  }

  if (!course) {
    return (
      <section className="auth-page">
        <div className="container">
          <div className="error-banner">{error || 'Course not found.'}</div>
          <Link to={dashboardPath} className="btn btn-secondary">
            &larr; Back to Dashboard
          </Link>
        </div>
      </section>
    );
  }

  // Group materials by their Topic ID; older materials with no topicRef stay in "generalMaterials"
  const getTopicMaterials = (topicId) =>
    materials.filter((m) => m.topicRef === topicId);
  const generalMaterials = materials.filter((m) => !m.topicRef);

  return (
    <section className="auth-page">
      <div className="container">
        <Link to={dashboardPath} className="inline-back-link">
          &larr; Back to Dashboard
        </Link>

        {/* Course Header with One-Click Publish / Enroll */}
        <div className="card course-hero-card">
          <div className="instructor-card-top">
            <div>
              <span className="section-label">
                {course.category} &bull; {course.level || 'Beginner'}
              </span>
              <h1>{course.title}</h1>
              <p style={{ color: 'var(--text-body)', marginTop: '6px' }}>
                {course.description}
              </p>
              <p className="mini-subtext" style={{ marginTop: '10px' }}>
                Instructor:{' '}
                <strong>{course.instructor?.name || 'Unassigned'}</strong>
                {course.instructor?.department
                  ? ` (${course.instructor.department})`
                  : ''}{' '}
                &bull; {topics.length} {topics.length === 1 ? 'topic' : 'topics'}{' '}
                &bull; {materials.length}{' '}
                {materials.length === 1 ? 'material' : 'materials'} &bull;{' '}
                {course.enrolledCount} enrolled
              </p>
            </div>

            <div className="builder-header-actions">
              <span className={`status-badge status-${course.status}`}>
                {course.status.toUpperCase()}
              </span>
              {course.canManage && (
                <button
                  type="button"
                  className={
                    course.status === 'published'
                      ? 'btn btn-secondary btn-sm'
                      : 'btn btn-primary btn-sm'
                  }
                  onClick={handleTogglePublish}
                >
                  {course.status === 'published'
                    ? 'Move to Draft'
                    : 'Publish Course'}
                </button>
              )}
              {savedUser?.role === 'student' && !course.isEnrolled && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleEnroll}
                >
                  Enroll Now
                </button>
              )}
            </div>
          </div>

          {/* Student Progress Bar (enrolled students only) */}
          {savedUser?.role === 'student' && course.isEnrolled && (
            <div className="course-progress-box">
              <div className="course-progress-header">
                <strong>Your Progress</strong>
                <span>
                  {progress.overallPercentage}% &bull; {progress.completedCount} /{' '}
                  {progress.totalTopics} topics completed
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${progress.overallPercentage}%` }}
                />
              </div>
              {progress.allTopicsCompleted && (
                <p className="progress-complete-note">
                  &#10003; All topics completed! Great job finishing this course.
                </p>
              )}
            </div>
          )}

          {/* Simple 3-step visual guide for instructors */}
          {course.canManage && (
            <div className="builder-steps">
              <span className="builder-step done">&#10003; 1. Course Created</span>
              <span className="builder-step-arrow">&rarr;</span>
              <span className={`builder-step ${topics.length > 0 ? 'done' : 'active'}`}>
                {topics.length > 0 ? '✓' : '2.'} Add Topics ({topics.length})
              </span>
              <span className="builder-step-arrow">&rarr;</span>
              <span className={`builder-step ${materials.length > 0 ? 'done' : topics.length > 0 ? 'active' : ''}`}>
                {materials.length > 0 ? '✓' : '3.'} Add Materials ({materials.length})
              </span>
              <span className="builder-step-arrow">&rarr;</span>
              <span className={`builder-step ${course.status === 'published' ? 'done' : ''}`}>
                {course.status === 'published' ? '✓ Published' : '4. Click Publish'}
              </span>
            </div>
          )}
        </div>

        {message && <div className="success-message">{message}</div>}
        {error && <div className="error-banner">{error}</div>}
        {materialsBlockedMsg && (
          <div className="info-banner">{materialsBlockedMsg}</div>
        )}

        {/* Section Header + "+ Add Topic" button */}
        <div className="page-header-row" style={{ marginTop: '8px', marginBottom: '16px' }}>
          <h2 className="dashboard-section-heading" style={{ margin: 0 }}>
            Course Content ({topics.length} {topics.length === 1 ? 'Topic' : 'Topics'})
          </h2>
          {course.canManage && !editingTopicId && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setShowAddTopic(!showAddTopic);
                setTopicForm({ title: '', description: '', estimatedTime: '15 mins' });
              }}
            >
              {showAddTopic ? 'Cancel' : '+ Add Topic'}
            </button>
          )}
        </div>

        {/* Clean inline Create/Edit Topic Form */}
        {course.canManage && (showAddTopic || editingTopicId) && (
          <div className="card create-course-card">
            <h3 style={{ marginBottom: '12px' }}>
              {editingTopicId ? 'Edit Topic' : 'New Topic'}
            </h3>
            <form onSubmit={handleSaveTopic}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label htmlFor="topic-title">Topic Title *</label>
                  <input
                    id="topic-title"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Introduction to Java"
                    value={topicForm.title}
                    onChange={(e) =>
                      setTopicForm({ ...topicForm, title: e.target.value })
                    }
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="topic-time">Estimated Time</label>
                  <input
                    id="topic-time"
                    type="text"
                    className="form-input"
                    placeholder="e.g. 20 mins"
                    value={topicForm.estimatedTime}
                    onChange={(e) =>
                      setTopicForm({ ...topicForm, estimatedTime: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="topic-desc">Short Description (optional)</label>
                <input
                  id="topic-desc"
                  type="text"
                  className="form-input"
                  placeholder="What will students learn in this topic?"
                  value={topicForm.description}
                  onChange={(e) =>
                    setTopicForm({ ...topicForm, description: e.target.value })
                  }
                />
              </div>
              <div className="table-actions">
                <button type="submit" className="btn btn-primary btn-sm">
                  {editingTopicId ? 'Save Changes' : 'Add Topic'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={resetTopicForm}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Topics with Nested Learning Materials */}
        {topics.length === 0 ? (
          <div className="card empty-state-card">
            <p>
              {course.canManage
                ? 'Start by clicking "+ Add Topic" above to organize your course.'
                : 'No topics have been added to this course yet.'}
            </p>
          </div>
        ) : (
          <div className="instructor-list">
            {topics.map((topic, index) => {
              const topicMats = getTopicMaterials(topic.id);
              const isAddingHere = addingMaterialTopicId === topic.id;
              const isTopicExpanded = Boolean(expandedTopicIds[topic.id]) || isAddingHere;
              const isCompleted = progress.completedTopics.includes(topic.id);

              return (
                <article
                  key={topic.id}
                  className={`card topic-block ${isCompleted ? 'topic-completed' : ''}`}
                >
                  <div className="topic-item">
                    <button
                      type="button"
                      className="topic-left topic-toggle-btn"
                      onClick={() => toggleTopicExpand(topic.id)}
                      aria-expanded={isTopicExpanded}
                    >
                      <span
                        className={`topic-order-badge ${
                          isCompleted ? 'completed-badge' : ''
                        }`}
                      >
                        {isCompleted ? '✓' : topic.order}
                      </span>
                      <div>
                        <div className="topic-header">
                          <h3>{topic.title}</h3>
                          <span className="topic-chevron">
                            {isTopicExpanded ? '▾ Hide' : '▸ Show'}
                          </span>
                          {isCompleted && (
                            <span className="status-badge status-active">
                              COMPLETED
                            </span>
                          )}
                        </div>
                        {topic.description && (
                          <p className="mini-subtext">{topic.description}</p>
                        )}
                        <p className="mini-subtext">
                          {topic.estimatedTime || '15 mins'} &bull;{' '}
                          {topicMats.length} material{topicMats.length === 1 ? '' : 's'}
                        </p>
                      </div>
                    </button>

                    {savedUser?.role === 'student' && course.isEnrolled && (
                      <div className="table-actions">
                        <button
                          type="button"
                          className={
                            isCompleted
                              ? 'btn btn-completed btn-sm'
                              : 'btn btn-primary btn-sm'
                          }
                          onClick={() => handleToggleTopicComplete(topic.id)}
                        >
                          {isCompleted ? '✓ Read (Undo)' : 'Mark as Read'}
                        </button>
                      </div>
                    )}

                    {course.canManage && (
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => openMaterialForm(topic.id)}
                        >
                          {isAddingHere ? 'Close' : '+ Add Material'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={index === 0}
                          onClick={() => handleMoveTopic(topic.id, 'up')}
                          title="Move up"
                        >
                          &uarr;
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={index === topics.length - 1}
                          onClick={() => handleMoveTopic(topic.id, 'down')}
                          title="Move down"
                        >
                          &darr;
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleStartEditTopic(topic)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteTopic(topic)}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Nested inline Add Material form for THIS topic */}
                  {course.canManage && isAddingHere && (
                    <form
                      className="inline-material-form"
                      onSubmit={(e) => handleAddMaterial(e, topic.id)}
                    >
                      <div className="form-grid-2">
                        <div className="form-group">
                          <label>Material Type</label>
                          <select
                            className="form-input"
                            value={materialForm.type}
                            onChange={(e) =>
                              setMaterialForm({ ...materialForm, type: e.target.value })
                            }
                          >
                            <option value="video">Video URL</option>
                            <option value="pdf">PDF URL</option>
                            <option value="link">External Link</option>
                            <option value="text">Text Explanation</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Title *</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="e.g. Loops Video Tutorial"
                            value={materialForm.title}
                            onChange={(e) =>
                              setMaterialForm({ ...materialForm, title: e.target.value })
                            }
                          />
                        </div>
                      </div>

                      {materialForm.type === 'text' ? (
                        <div className="form-group">
                          <label>Explanation Text *</label>
                          <textarea
                            rows="3"
                            className="form-input form-textarea"
                            placeholder="Write a clear explanation for students..."
                            value={materialForm.contentText}
                            onChange={(e) =>
                              setMaterialForm({
                                ...materialForm,
                                contentText: e.target.value,
                              })
                            }
                          />
                        </div>
                      ) : (
                        <div className="form-group">
                          <label>
                            {materialForm.type === 'pdf'
                              ? 'PDF Link / URL *'
                              : materialForm.type === 'video'
                                ? 'Video URL (YouTube, etc.) *'
                                : 'External Resource URL *'}
                          </label>
                          <input
                            type="url"
                            className="form-input"
                            placeholder="https://..."
                            value={materialForm.contentUrl}
                            onChange={(e) =>
                              setMaterialForm({
                                ...materialForm,
                                contentUrl: e.target.value,
                              })
                            }
                          />
                        </div>
                      )}

                      <div className="form-group">
                        <label>Short Note (optional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Brief summary of this resource"
                          value={materialForm.description}
                          onChange={(e) =>
                            setMaterialForm({
                              ...materialForm,
                              description: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="table-actions">
                        <button type="submit" className="btn btn-primary btn-sm">
                          Save Material
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setAddingMaterialTopicId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Materials nested inside this topic (collapsible) */}
                  {isTopicExpanded && topicMats.length > 0 && (
                    <div className="nested-materials">
                      {topicMats.map((mat) => {
                        const isLongText =
                          mat.type === 'text' &&
                          mat.contentText &&
                          (mat.contentText.length > 140 ||
                            mat.contentText.includes('\n'));
                        const isTextOpen = Boolean(expandedTextIds[mat._id]);

                        return (
                          <div key={mat._id} className="nested-material-row">
                            <div className="nested-material-info">
                              <span className={`material-type-badge type-${mat.type || 'link'}`}>
                                {typeLabels[mat.type] || 'LINK'}
                              </span>
                              <div>
                                <strong>{mat.title}</strong>
                                {mat.description && (
                                  <p className="mini-subtext">{mat.description}</p>
                                )}
                                {mat.type === 'text' && mat.contentText && (
                                  <div>
                                    <p
                                      className={`text-material-body ${
                                        !isTextOpen && isLongText
                                          ? 'text-clamped'
                                          : ''
                                      }`}
                                      onClick={() =>
                                        isLongText && toggleTextExpand(mat._id)
                                      }
                                      style={
                                        isLongText
                                          ? { cursor: 'pointer' }
                                          : undefined
                                      }
                                    >
                                      {mat.contentText}
                                    </p>
                                    {isLongText && (
                                      <button
                                        type="button"
                                        className="read-more-btn"
                                        onClick={() => toggleTextExpand(mat._id)}
                                      >
                                        {isTextOpen ? 'Show less' : 'Read full text'}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="table-actions">
                              {mat.contentUrl && (
                                <a
                                  href={mat.contentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn btn-outline btn-sm"
                                >
                                  Open
                                </a>
                              )}
                              {course.canManage && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => handleDeleteMaterial(mat._id)}
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Whole-Course Additional Resources */}
        <div className="page-header-row" style={{ marginTop: '32px', marginBottom: '16px' }}>
          <h2 className="dashboard-section-heading" style={{ margin: 0 }}>
            Additional Course Resources ({generalMaterials.length})
          </h2>
          {course.canManage && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => openMaterialForm('course')}
            >
              {addingMaterialTopicId === 'course'
                ? 'Cancel'
                : '+ Add Resource'}
            </button>
          )}
        </div>

        {course.canManage && addingMaterialTopicId === 'course' && (
          <form
            className="card inline-material-form"
            style={{ marginBottom: '16px' }}
            onSubmit={(e) => handleAddMaterial(e, 'course')}
          >
            <h3 style={{ marginBottom: '12px' }}>Add Whole-Course Resource</h3>
            <div className="form-grid-2">
              <div className="form-group">
                <label>Resource Type</label>
                <select
                  className="form-input"
                  value={materialForm.type}
                  onChange={(e) =>
                    setMaterialForm({ ...materialForm, type: e.target.value })
                  }
                >
                  <option value="pdf">PDF URL</option>
                  <option value="link">External Link</option>
                  <option value="video">Video URL</option>
                  <option value="text">Text Notes</option>
                </select>
              </div>
              <div className="form-group">
                <label>Title *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Course Syllabus / Cheat Sheet"
                  value={materialForm.title}
                  onChange={(e) =>
                    setMaterialForm({ ...materialForm, title: e.target.value })
                  }
                />
              </div>
            </div>

            {materialForm.type === 'text' ? (
              <div className="form-group">
                <label>Text Content *</label>
                <textarea
                  rows="3"
                  className="form-input form-textarea"
                  placeholder="Write general course notes or guidelines..."
                  value={materialForm.contentText}
                  onChange={(e) =>
                    setMaterialForm({
                      ...materialForm,
                      contentText: e.target.value,
                    })
                  }
                />
              </div>
            ) : (
              <div className="form-group">
                <label>Resource URL *</label>
                <input
                  type="url"
                  className="form-input"
                  placeholder="https://..."
                  value={materialForm.contentUrl}
                  onChange={(e) =>
                    setMaterialForm({
                      ...materialForm,
                      contentUrl: e.target.value,
                    })
                  }
                />
              </div>
            )}

            <div className="form-group">
              <label>Short Note (optional)</label>
              <input
                type="text"
                className="form-input"
                placeholder="Brief summary of this resource"
                value={materialForm.description}
                onChange={(e) =>
                  setMaterialForm({
                    ...materialForm,
                    description: e.target.value,
                  })
                }
              />
            </div>

            <div className="table-actions">
              <button type="submit" className="btn btn-primary btn-sm">
                Save Resource
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setAddingMaterialTopicId(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {generalMaterials.length === 0 ? (
          <div className="card empty-state-card">
            <p>
              {course.canManage
                ? 'No additional resources yet. Click "+ Add Resource" for whole-course PDFs, cheat sheets, or links.'
                : 'No additional course resources added yet.'}
            </p>
          </div>
        ) : (
          <div className="instructor-list">
            {generalMaterials.map((mat) => {
              const isLongText =
                mat.type === 'text' &&
                mat.contentText &&
                (mat.contentText.length > 140 || mat.contentText.includes('\n'));
              const isTextOpen = Boolean(expandedTextIds[mat._id]);

              return (
                <article key={mat._id} className="card nested-material-row" style={{ backgroundColor: '#ffffff' }}>
                  <div className="nested-material-info">
                    <span className={`material-type-badge type-${mat.type || 'link'}`}>
                      {typeLabels[mat.type] || 'LINK'}
                    </span>
                    <div>
                      <strong>{mat.title}</strong>
                      {mat.description && (
                        <p className="mini-subtext">{mat.description}</p>
                      )}
                      {mat.type === 'text' && mat.contentText && (
                        <div>
                          <p
                            className={`text-material-body ${
                              !isTextOpen && isLongText ? 'text-clamped' : ''
                            }`}
                            onClick={() => isLongText && toggleTextExpand(mat._id)}
                            style={isLongText ? { cursor: 'pointer' } : undefined}
                          >
                            {mat.contentText}
                          </p>
                          {isLongText && (
                            <button
                              type="button"
                              className="read-more-btn"
                              onClick={() => toggleTextExpand(mat._id)}
                            >
                              {isTextOpen ? 'Show less' : 'Read full text'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="table-actions">
                    {mat.contentUrl && (
                      <a
                        href={mat.contentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline btn-sm"
                      >
                        Open Resource
                      </a>
                    )}
                    {course.canManage && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleDeleteMaterial(mat._id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Assessments Section (Step 1: Topic Quizzes & Final Assessment) */}
        {(course.canManage || course.isEnrolled) && (
          <>
            <div
              className="page-header-row"
              style={{ marginTop: '32px', marginBottom: '16px' }}
            >
              <h2 className="dashboard-section-heading" style={{ margin: 0 }}>
                Assessments ({assessments.length})
              </h2>
              {course.canManage && (
                <div className="table-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setAssessmentForm({
                        title: '',
                        type: 'topic',
                        topicId: topics[0]?.id || '',
                        customPrompt: '',
                        durationMinutes: 10,
                        passingMarks: 50,
                      });
                      setShowAssessmentForm(true);
                    }}
                  >
                    + Topic Quiz
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setAssessmentForm({
                        title: '',
                        type: 'general',
                        topicId: '',
                        customPrompt: '',
                        durationMinutes: 15,
                        passingMarks: 50,
                      });
                      setShowAssessmentForm(true);
                    }}
                  >
                    + General Quiz
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setAssessmentForm({
                        title: `${course.title} Final Assessment`,
                        type: 'final',
                        topicId: '',
                        customPrompt: '',
                        durationMinutes: 30,
                        passingMarks: 50,
                      });
                      setShowAssessmentForm(true);
                    }}
                  >
                    + Final Assessment
                  </button>
                </div>
              )}
            </div>

            {course.canManage && showAssessmentForm && (
              <div className="card create-course-card">
                <h3 style={{ marginBottom: '12px' }}>
                  {assessmentForm.type === 'final'
                    ? 'Create Final Assessment'
                    : assessmentForm.type === 'general'
                      ? 'Create General Quiz (Custom Topics / Matter)'
                      : 'Create Topic Quiz'}
                </h3>
                <form onSubmit={handleCreateAssessment}>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label>Title *</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder={
                          assessmentForm.type === 'general'
                            ? 'e.g. Frontend Practice Quiz'
                            : 'e.g. Loops Practice Quiz'
                        }
                        value={assessmentForm.title}
                        onChange={(e) =>
                          setAssessmentForm({
                            ...assessmentForm,
                            title: e.target.value,
                          })
                        }
                      />
                    </div>
                    {assessmentForm.type === 'topic' && (
                      <div className="form-group">
                        <label>Select Topic *</label>
                        <select
                          className="form-input"
                          value={assessmentForm.topicId}
                          onChange={(e) =>
                            setAssessmentForm({
                              ...assessmentForm,
                              topicId: e.target.value,
                            })
                          }
                        >
                          <option value="">Choose a topic</option>
                          {topics.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.order}. {t.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="form-group">
                      <label>Duration (minutes)</label>
                      <input
                        type="number"
                        min="1"
                        className="form-input"
                        value={assessmentForm.durationMinutes}
                        onChange={(e) =>
                          setAssessmentForm({
                            ...assessmentForm,
                            durationMinutes: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label>Passing Marks (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        className="form-input"
                        value={assessmentForm.passingMarks}
                        onChange={(e) =>
                          setAssessmentForm({
                            ...assessmentForm,
                            passingMarks: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                  {assessmentForm.type === 'general' && (
                    <div className="form-group">
                      <label>Custom Topics / Matter for AI Questions (Optional)</label>
                      <textarea
                        rows={3}
                        className="form-input"
                        placeholder="e.g. Frontend basics covering HTML semantic tags, CSS Flexbox, JavaScript closures, and how React fits into modern web apps."
                        value={assessmentForm.customPrompt}
                        onChange={(e) =>
                          setAssessmentForm({
                            ...assessmentForm,
                            customPrompt: e.target.value,
                          })
                        }
                      />
                      <span className="mini-subtext">
                        General quizzes are open anytime to enrolled students and do not block the Final Assessment.
                      </span>
                    </div>
                  )}
                  <div className="table-actions">
                    <button type="submit" className="btn btn-primary btn-sm">
                      Create &amp; Add Questions &rarr;
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowAssessmentForm(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            {assessments.length === 0 ? (
              <div className="card empty-state-card">
                <p>
                  {course.canManage
                    ? 'No assessments yet. Create a Topic Quiz, General Quiz, or Final Assessment above.'
                    : 'No published assessments available yet.'}
                </p>
              </div>
            ) : (
              <div className="instructor-list">
                {assessments.map((item) => {
                  const isFinalLocked =
                    !course.canManage &&
                    item.type === 'final' &&
                    !item.myResult?.passed &&
                    (!progress.allTopicsCompleted ||
                      Boolean(item.finalLockInfo?.locked));

                  return (
                    <article key={item.id} className="card topic-item">
                      <div>
                        <div className="topic-header">
                          <span className="level-badge">
                            {item.type === 'final'
                              ? 'FINAL ASSESSMENT'
                              : item.type === 'general'
                                ? 'GENERAL QUIZ'
                                : `TOPIC QUIZ • ${item.topic?.title || 'Topic'}`}
                          </span>
                          {course.canManage && (
                            <span
                              className={`status-badge ${
                                item.published ? 'status-published' : 'status-draft'
                              }`}
                            >
                              {item.published ? 'PUBLISHED' : 'DRAFT'}
                            </span>
                          )}
                          {isFinalLocked && (
                            <span className="status-badge status-pending">
                              LOCKED
                            </span>
                          )}
                        </div>
                        <h3 style={{ marginTop: '6px' }}>{item.title}</h3>
                        {item.type === 'general' && item.customPrompt && (
                          <p className="mini-subtext" style={{ color: '#4b5563' }}>
                            Scope: {item.customPrompt.length > 140 ? `${item.customPrompt.slice(0, 140)}…` : item.customPrompt}
                          </p>
                        )}
                        <p className="mini-subtext">
                          {item.durationMinutes} mins &bull; Passing:{' '}
                          {item.passingMarks}% &bull; {item.approvedCount} approved{' '}
                          {item.approvedCount === 1 ? 'question' : 'questions'}
                          {course.canManage && item.pendingCount > 0
                            ? ` • ${item.pendingCount} pending review`
                            : ''}
                          {!course.canManage && item.myResult
                            ? ` • Your Score: ${item.myResult.score}/${item.myResult.totalQuestions} (${item.myResult.percentage}% ${item.myResult.passed ? 'Passed' : 'Failed'})`
                            : ''}
                        </p>
                        {isFinalLocked && (
                          <p className="mini-subtext" style={{ color: '#92400e', fontWeight: 500 }}>
                            {item.retakeInfo?.reason === 'final_failed_restart'
                              ? `You failed your previous Final Assessment. Complete all topics and pass every topic quiz again to unlock a retry.${
                                  item.finalLockInfo?.remainingQuizzes?.length > 0
                                    ? ` Remaining quizzes: ${item.finalLockInfo.remainingQuizzes.join(', ')}.`
                                    : ''
                                }`
                              : !progress.allTopicsCompleted &&
                                  item.finalLockInfo?.remainingQuizzes?.length > 0
                                ? `Complete all topics and pass every topic quiz to unlock. Remaining quizzes: ${item.finalLockInfo.remainingQuizzes.join(', ')}.`
                                : item.finalLockInfo?.remainingQuizzes?.length > 0
                                  ? `Pass every topic quiz to unlock this Final Assessment. Remaining: ${item.finalLockInfo.remainingQuizzes.join(', ')}.`
                                  : 'Complete all course topics to unlock this Final Assessment.'}
                          </p>
                        )}
                        {!course.canManage && item.retakeInfo?.reason === 'cooldown' && (
                          <p className="mini-subtext" style={{ color: '#b45309', fontWeight: 600 }}>
                            &#9203; {item.retakeInfo.message}
                          </p>
                        )}
                        {!course.canManage && item.retakeInfo?.reason === 'mastered' && (
                          <p className="mini-subtext" style={{ color: '#047857', fontWeight: 600 }}>
                            &#10003; Mastered (80%+) — no retake needed!
                          </p>
                        )}
                        {!course.canManage && item.retakeInfo?.reason === 'improve_anytime' && (
                          <p className="mini-subtext" style={{ color: '#4338ca', fontWeight: 600 }}>
                            Score 50–79%: Retake anytime to reach 80%+ mastery.
                          </p>
                        )}
                        {!course.canManage && !item.myResult && !isFinalLocked && (
                          <p className="mini-subtext" style={{ color: '#6b7280' }}>
                            {item.type === 'final'
                              ? 'Rule: Unlocks after all topics & topic quizzes are passed • 1 attempt per round (failing resets to Topic 1).'
                              : 'Rules: <50% wait 10h after review • 50–79% retry anytime • 80%+ mastered.'}
                          </p>
                        )}
                      </div>

                      <div className="table-actions">
                        {course.canManage ? (
                          <>
                            <Link
                              to={`/assessments/${item.id}`}
                              className="btn btn-primary btn-sm"
                            >
                              Manage Questions
                            </Link>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteAssessment(item)}
                            >
                              Delete
                            </button>
                          </>
                        ) : isFinalLocked ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled
                          >
                            {item.retakeInfo?.reason === 'final_failed_restart'
                              ? 'Restart Topics & Quizzes'
                              : 'Locked'}
                          </button>
                        ) : item.attemptStatus === 'submitted' ||
                          item.attemptStatus === 'expired' ? (
                          <Link
                            to={`/assessments/${item.id}/take`}
                            className={`btn btn-sm ${
                              item.retakeInfo?.reason === 'mastered' ||
                              item.retakeInfo?.reason === 'final_passed'
                                ? 'btn-completed'
                                : item.retakeInfo?.canRetake
                                  ? 'btn-primary'
                                  : 'btn-outline'
                            }`}
                          >
                            {item.retakeInfo?.reason === 'mastered'
                              ? `Mastered (${item.myResult?.percentage ?? 0}%)`
                              : item.retakeInfo?.reason === 'final_passed'
                                ? `Passed (${item.myResult?.percentage ?? 0}%)`
                                : item.retakeInfo?.reason === 'cooldown'
                                  ? item.retakeInfo.statusLabel
                                  : item.retakeInfo?.canRetake
                                    ? `Result / Retake (${item.myResult?.percentage ?? 0}%)`
                                    : `View Result (${item.myResult?.percentage ?? 0}%)`}
                          </Link>
                        ) : (
                          <Link
                            to={`/assessments/${item.id}/take`}
                            className="btn btn-primary btn-sm"
                          >
                            {item.attemptStatus === 'in_progress'
                              ? 'Resume Quiz'
                              : item.type === 'final'
                                ? 'Start Final'
                                : 'Start Quiz'}
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Class Performance & Analytics (Owner Instructor / Admin) */}
        {course.canManage && (
          <>
            <div
              className="page-header-row"
              style={{ marginTop: '32px', marginBottom: '16px' }}
            >
              <h2 className="dashboard-section-heading" style={{ margin: 0 }}>
                Class Performance &amp; Analytics
              </h2>
              {classAnalytics.studentPerformance.length > 0 && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    downloadCsv(
                      `${course.title.replace(/\s+/g, '-').toLowerCase()}-report.csv`,
                      [
                        'Name',
                        'Roll No',
                        'Email',
                        'Department',
                        'Year',
                        'Progress %',
                        'Completed Topics',
                        'Assessments Taken',
                        'Avg Score %',
                        'Latest Score %',
                      ],
                      classAnalytics.studentPerformance.map((s) => [
                        s.name,
                        s.rollNumber,
                        s.email,
                        s.department,
                        s.yearOfStudy,
                        `${s.progressPercentage}%`,
                        `${s.completedCount}/${s.totalTopics}`,
                        s.assessmentsTaken,
                        s.averageScore !== null ? `${s.averageScore}%` : '-',
                        s.latestScore !== null ? `${s.latestScore}%` : '-',
                      ])
                    )
                  }
                >
                  Export CSV Report
                </button>
              )}
            </div>

            <div className="stats-grid stats-grid-4">
              <div className="stat-card">
                <span className="stat-label">Students Enrolled</span>
                <strong className="stat-value">
                  {classAnalytics.summary.enrolledCount}
                </strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Avg Course Progress</span>
                <strong className="stat-value">
                  {classAnalytics.summary.averageProgress}%
                </strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Avg Assessment Score</span>
                <strong className="stat-value">
                  {classAnalytics.summary.averageScore}%
                </strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Total Submissions</span>
                <strong className="stat-value">
                  {classAnalytics.summary.totalSubmissions}
                </strong>
              </div>
            </div>

            {classAnalytics.topicPerformance.length > 0 && (
              <div className="card" style={{ marginBottom: '20px' }}>
                <h3 style={{ marginBottom: '14px' }}>
                  Class-Wide Topic Performance (Weakest First)
                </h3>
                <div className="instructor-list">
                  {classAnalytics.topicPerformance.map((tp) => (
                    <div key={tp.topic} className="topic-perf-row">
                      <div className="course-progress-header">
                        <strong>{tp.topic}</strong>
                        <span>
                          {tp.correct}/{tp.total} correct ({tp.percentage}%)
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

            {classAnalytics.studentPerformance.length === 0 ? (
              <div className="card empty-state-card">
                <p>No students enrolled in this course yet.</p>
              </div>
            ) : (
              <>
                <div className="filter-bar">
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Search students by name, roll number, or email..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                </div>
                <div className="table-card card">
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Roll No</th>
                          <th>Department / Year</th>
                          <th>Progress</th>
                          <th>Quizzes</th>
                          <th>Avg Score</th>
                          <th>Latest Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {classAnalytics.studentPerformance
                          .filter(
                            (stud) =>
                              !studentSearch.trim() ||
                              stud.name
                                .toLowerCase()
                                .includes(studentSearch.toLowerCase()) ||
                              stud.rollNumber
                                .toLowerCase()
                                .includes(studentSearch.toLowerCase()) ||
                              stud.email
                                .toLowerCase()
                                .includes(studentSearch.toLowerCase())
                          )
                          .map((stud) => (
                            <tr key={stud.id}>
                              <td>
                                <strong>{stud.name}</strong>
                                <div className="mini-subtext">{stud.email}</div>
                              </td>
                              <td>{stud.rollNumber}</td>
                              <td>
                                {stud.department} &bull; {stud.yearOfStudy}
                              </td>
                              <td>
                                <strong>{stud.progressPercentage}%</strong>
                                <div className="mini-subtext">
                                  {stud.completedCount}/{stud.totalTopics} topics
                                </div>
                              </td>
                              <td>{stud.assessmentsTaken}</td>
                              <td>
                                {stud.averageScore !== null
                                  ? `${stud.averageScore}%`
                                  : '-'}
                              </td>
                              <td>
                                {stud.latestScore !== null ? (
                                  <span
                                    className={`status-badge ${
                                      stud.latestScore < 50
                                        ? 'status-rejected'
                                        : 'status-active'
                                    }`}
                                    style={{ marginBottom: 0 }}
                                  >
                                    {stud.latestScore}%
                                  </span>
                                ) : (
                                  '-'
                                )}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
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

export default CourseDetails;
