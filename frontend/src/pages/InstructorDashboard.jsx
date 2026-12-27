import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { getSavedUser } from '../utils/auth';
import { AnimatedCounter, CatMascot, FoxMascot } from '../components/Mascot';
import ConfirmModal from '../components/ConfirmModal';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function InstructorDashboard() {
  const navigate = useNavigate();
  const [instructor, setInstructor] = useState(getSavedUser());
  const [courses, setCourses] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [courseSearch, setCourseSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    level: 'Beginner',
    imageUrl: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [confirmState, setConfirmState] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const token = localStorage.getItem('token');
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      // Always fetch the latest instructor status from MongoDB
      const meRes = await axios.get(`${API_URL}/api/auth/me`, authHeaders);
      const currentUser = meRes.data.user;
      setInstructor(currentUser);
      localStorage.setItem('user', JSON.stringify(currentUser));

      // Only load courses & notifications when approved ("active")
      if (currentUser.status === 'active') {
        const [courseRes, notifRes] = await Promise.all([
          axios.get(`${API_URL}/api/courses/my`, authHeaders),
          axios.get(`${API_URL}/api/notifications/my`, authHeaders),
        ]);
        setCourses(courseRes.data.courses);
        setNotifications(notifRes.data.notifications);
        setUnreadCount(notifRes.data.unreadCount);
      } else {
        setCourses([]);
        setNotifications([]);
        setUnreadCount(0);
      }
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login/instructor');
        return;
      }
      setError('Unable to load your dashboard.');
    } finally {
      setIsLoading(false);
    }
  }, [navigate, token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleCreateCourse = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (
      !formData.title.trim() ||
      !formData.description.trim() ||
      !formData.category.trim()
    ) {
      setError('Title, description, and category are required.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await axios.post(`${API_URL}/api/courses`, formData, authHeaders);
      const newCourseId = res.data.course?._id;
      setFormData({
        title: '',
        description: '',
        category: '',
        level: 'Beginner',
        imageUrl: '',
      });
      setShowCreateForm(false);

      // Take instructor straight into the Course Builder to add topics & publish!
      if (newCourseId) {
        navigate(`/courses/${newCourseId}`);
        return;
      }
      setMessage('Course created! Open it to add topics and publish.');
      loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create course.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePublish = async (course) => {
    setMessage('');
    setError('');
    const nextStatus = course.status === 'published' ? 'draft' : 'published';
    try {
      await axios.patch(
        `${API_URL}/api/courses/${course.id}`,
        { status: nextStatus },
        authHeaders
      );
      setMessage(
        nextStatus === 'published'
          ? `"${course.title}" is now published and visible to students.`
          : `"${course.title}" moved back to draft.`
      );
      loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update course.');
    }
  };

  const handleDeleteCourse = (course) => {
    setConfirmState({
      title: 'Delete Course?',
      message: `Delete "${course.title}" and all its materials? This cannot be undone.`,
      confirmText: 'Delete Course',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        setMessage('');
        setError('');
        try {
          await axios.delete(`${API_URL}/api/courses/${course.id}`, authHeaders);
          setMessage(`"${course.title}" deleted.`);
          loadDashboard();
        } catch (err) {
          setError(err.response?.data?.message || 'Failed to delete course.');
        }
      },
    });
  };

  const handleMarkRead = async (notificationId) => {
    try {
      await axios.patch(
        `${API_URL}/api/notifications/${notificationId}/read`,
        {},
        authHeaders
      );
      loadDashboard();
    } catch {
      // ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await axios.patch(
        `${API_URL}/api/notifications/read-all`,
        {},
        authHeaders
      );
      loadDashboard();
    } catch {
      // ignore transient error
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login/instructor');
  };

  if (isLoading) {
    return (
      <section className="auth-page">
        <div className="container">
          <div className="loading-mascot-wrap">
            <CatMascot mood="sleep" size={115} />
            <p>Loading your dashboard...</p>
          </div>
        </div>
      </section>
    );
  }

  // Waiting / Rejected screen shown when Instructor is logged in but not yet approved
  if (instructor?.status === 'pending' || instructor?.status === 'rejected') {
    const isPending = instructor.status === 'pending';

    return (
      <section className="auth-page">
        <div className="container">
          <div className="login-card" style={{ maxWidth: '540px', textAlign: 'center' }}>
            <img
              src={instructor.profileImage || '/avatars/avatar-1.svg'}
              alt={instructor.name}
              className="instructor-photo"
              style={{ width: '88px', height: '88px', margin: '0 auto 14px', display: 'block' }}
            />
            <span className={`status-badge status-${instructor.status}`}>
              {isPending ? 'WAITING FOR ADMIN APPROVAL' : 'ACCOUNT REJECTED'}
            </span>
            <h1 style={{ fontSize: '1.65rem', marginBottom: '10px' }}>
              {isPending
                ? 'Your account is waiting for admin approval'
                : 'Your instructor application was rejected'}
            </h1>
            <p style={{ color: 'var(--text-body)', marginBottom: '20px' }}>
              {isPending
                ? `Thanks for registering, ${instructor.name}. Once an Admin reviews and approves your profile, you will be able to create courses and add learning materials.`
                : instructor.rejectionReason
                  ? `Reason: ${instructor.rejectionReason}`
                  : 'Please contact the platform admin for more details.'}
            </p>

            <div className="card" style={{ textAlign: 'left', marginBottom: '22px', backgroundColor: 'var(--bg-subtle)' }}>
              <p><strong>Name:</strong> {instructor.name}</p>
              <p><strong>Email:</strong> {instructor.email}</p>
              <p><strong>Department:</strong> {instructor.department}</p>
              <p><strong>Qualification:</strong> {instructor.qualification}</p>
              <p><strong>Specialization:</strong> {instructor.specialization}</p>
            </div>

            <div className="table-actions" style={{ justifyContent: 'center' }}>
              {isPending && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={loadDashboard}
                >
                  Check Approval Status
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const publishedCount = courses.filter((c) => c.status === 'published').length;
  const totalStudents = courses.reduce((sum, c) => sum + (c.enrolledCount || 0), 0);

  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      !courseSearch.trim() ||
      course.title.toLowerCase().includes(courseSearch.toLowerCase()) ||
      course.category.toLowerCase().includes(courseSearch.toLowerCase());
    const matchesStatus = !statusFilter || course.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <section className="auth-page">
      <div className="container">
        <div className="dashboard-hero-banner">
          <div className="instructor-mini-profile">
            <img
              src={instructor?.profileImage || '/avatars/avatar-1.svg'}
              alt={instructor?.name}
              className="instructor-photo"
              style={{ borderColor: 'rgba(255,255,255,0.6)' }}
            />
            <div>
              <span className="section-label">Instructor Dashboard</span>
              <h1>Welcome, {instructor?.name}</h1>
              <p className="mini-subtext">
                {instructor?.qualification} &bull; {instructor?.department}
              </p>
            </div>
          </div>
          <div className="dashboard-hero-right">
            <FoxMascot mood="glasses" size={100} className="dashboard-hero-mascot" />
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowCreateForm(!showCreateForm)}
            >
              {showCreateForm ? 'Close Form' : '+ Create Course'}
            </button>
          </div>
        </div>

        {/* Animated Summary Stats */}
        <div className="stats-grid stats-grid-4">
          <div className="stat-card">
            <span className="stat-label">My Courses</span>
            <strong className="stat-value">
              <AnimatedCounter value={courses.length} />
            </strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Published</span>
            <strong className="stat-value">
              <AnimatedCounter value={publishedCount} />
            </strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Enrolled Students</span>
            <strong className="stat-value">
              <AnimatedCounter value={totalStudents} />
            </strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Assessments &amp; AI</span>
            <strong className="stat-value stat-hold">Active</strong>
          </div>
        </div>

        {message && <div className="success-message">{message}</div>}
        {error && <div className="error-banner">{error}</div>}

        {/* Enrollment Notifications Panel */}
        <div className="card" style={{ marginBottom: '26px' }}>
          <div className="instructor-card-top" style={{ marginBottom: '12px' }}>
            <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              Notifications
              {unreadCount > 0 && (
                <span className="notif-count-badge">{unreadCount} new</span>
              )}
            </h2>
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleMarkAllRead}
              >
                Mark all read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="mini-subtext">
              No notifications yet. You will be notified here whenever a student enrolls in your course.
            </p>
          ) : (
            <div className="notif-list">
              {notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className={`notif-item ${!n.isRead ? 'unread' : ''}`}
                >
                  <div>
                    <div className="topic-header">
                      {!n.isRead && <span className="unread-dot" />}
                      <strong>{n.title}</strong>
                    </div>
                    <p className="mini-subtext">{n.message}</p>
                    <p className="mini-subtext">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="table-actions">
                    {n.course?._id && (
                      <Link
                        to={`/courses/${n.course._id}`}
                        className="btn btn-outline btn-sm"
                      >
                        View Course
                      </Link>
                    )}
                    {!n.isRead && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleMarkRead(n.id)}
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Create Course Form */}
        {showCreateForm && (
          <div className="card create-course-card">
            <h2 style={{ marginBottom: '16px' }}>Create New Course</h2>
            <form onSubmit={handleCreateCourse}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label htmlFor="title">Course Title *</label>
                  <input
                    id="title"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Full Stack Web Development"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="category">Category *</label>
                  <input
                    id="category"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Web Development"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="description">Description *</label>
                <textarea
                  id="description"
                  rows="3"
                  className="form-input form-textarea"
                  placeholder="Describe what students will learn..."
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                />
              </div>
              <div className="form-grid-2">
                <div className="form-group">
                  <label htmlFor="level">Course Level *</label>
                  <select
                    id="level"
                    className="form-input"
                    value={formData.level}
                    onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="imageUrl">Course Image URL (optional)</label>
                  <input
                    id="imageUrl"
                    type="url"
                    className="form-input"
                    placeholder="https://example.com/course-cover.jpg"
                    value={formData.imageUrl}
                    onChange={(e) =>
                      setFormData({ ...formData, imageUrl: e.target.value })
                    }
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={isSaving}>
                {isSaving ? 'Creating...' : 'Create & Add Topics →'}
              </button>
            </form>
          </div>
        )}

        {/* My Courses */}
        <h2 className="dashboard-section-heading">My Courses</h2>

        {courses.length > 0 && (
          <div className="filter-bar">
            <input
              type="text"
              className="form-input"
              placeholder="Search your courses by title or category..."
              value={courseSearch}
              onChange={(e) => setCourseSearch(e.target.value)}
            />
            <select
              className="form-input filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        )}

        {filteredCourses.length === 0 ? (
          <div className="card empty-state-card">
            <p>
              {courses.length === 0
                ? 'You have not created any courses yet. Click "+ Create Course" to begin.'
                : 'No courses match your search/filter.'}
            </p>
          </div>
        ) : (
          <div className="grid-2">
            {filteredCourses.map((course) => (
              <article key={course.id} className="card course-card">
                <div className="instructor-card-top">
                  <div>
                    <span className="mini-subtext">
                      {course.category} &bull;{' '}
                      <span className="level-badge">
                        {course.level || 'Beginner'}
                      </span>
                    </span>
                    <h3>{course.title}</h3>
                  </div>
                  <span className={`status-badge status-${course.status}`}>
                    {course.status.toUpperCase()}
                  </span>
                </div>
                <p>{course.description}</p>
                <p className="mini-subtext">
                  {course.topicCount || 0}{' '}
                  {(course.topicCount || 0) === 1 ? 'topic' : 'topics'} &bull;{' '}
                  {course.materialCount || 0}{' '}
                  {(course.materialCount || 0) === 1 ? 'material' : 'materials'}{' '}
                  &bull; {course.enrolledCount || 0} enrolled
                </p>
                <div className="approval-actions">
                  <Link
                    to={`/courses/${course.id}`}
                    className="btn btn-primary btn-sm"
                  >
                    Open Builder
                  </Link>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => handleTogglePublish(course)}
                  >
                    {course.status === 'published' ? 'Move to Draft' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleDeleteCourse(course)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Assessment Tools Summary */}
        <h2 className="dashboard-section-heading">Course Tools &amp; Analytics</h2>
        <div className="grid-3">
          <div className="card">
            <h3>Assessments</h3>
            <p>Open any course to create Topic Quizzes &amp; Final Assessments.</p>
          </div>
          <div className="card">
            <h3>AI Question Generator</h3>
            <p>Generate Gemini AI MCQs &amp; review/approve them before publishing.</p>
          </div>
          <div className="card">
            <h3>Student Performance</h3>
            <p>Open any course to view class topic averages, scores &amp; CSV reports.</p>
          </div>
        </div>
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

export default InstructorDashboard;
