import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AnimatedCounter, CatMascot, FoxMascot } from '../components/Mascot';
import ConfirmModal from '../components/ConfirmModal';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function AdminDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('');
  const [stats, setStats] = useState({});
  const [instructors, setInstructors] = useState([]);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [confirmState, setConfirmState] = useState(null);

  const token = localStorage.getItem('token');
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const hasLoadedRef = useRef(false);

  const loadData = useCallback(async () => {
    if (!hasLoadedRef.current) setIsLoading(true);
    setError('');
    try {
      const [statsRes, instRes, studRes, courseRes] = await Promise.all([
        axios.get(`${API_URL}/api/admin/stats`, authHeaders),
        axios.get(`${API_URL}/api/admin/instructors`, authHeaders),
        axios.get(`${API_URL}/api/admin/students`, authHeaders),
        axios.get(`${API_URL}/api/admin/courses`, authHeaders),
      ]);
      setStats(statsRes.data.stats);
      setInstructors(instRes.data.instructors);
      setStudents(studRes.data.students);
      setCourses(courseRes.data.courses);

      // Default smartly on first load: Pending if any exist, otherwise Courses
      setActiveTab((prev) =>
        prev
          ? prev
          : statsRes.data.stats.pendingInstructors > 0
            ? 'pending'
            : 'courses'
      );
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login/admin');
        return;
      }
      setError(
        err.response?.data?.message ||
          'Unable to load admin dashboard data. Make sure the backend is running.'
      );
    } finally {
      hasLoadedRef.current = true;
      setIsLoading(false);
    }
  }, [navigate, token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApproveOrReject = async (id, action, reason = '') => {
    setMessage('');
    setError('');
    try {
      const res = await axios.patch(
        `${API_URL}/api/admin/instructors/${id}/approve`,
        { action, rejectionReason: reason },
        authHeaders
      );
      setMessage(res.data.message);
      setRejectingId(null);
      setRejectionReason('');
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed.');
    }
  };

  const handleToggleUserStatus = async (role, id, nextStatus) => {
    setMessage('');
    setError('');
    try {
      const res = await axios.patch(
        `${API_URL}/api/admin/${role}s/${id}/status`,
        { status: nextStatus },
        authHeaders
      );
      setMessage(res.data.message);
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Status update failed.');
    }
  };

  const handleToggleCourseStatus = async (courseId, nextStatus) => {
    setMessage('');
    setError('');
    try {
      await axios.patch(
        `${API_URL}/api/courses/${courseId}`,
        { status: nextStatus },
        authHeaders
      );
      setMessage(`Course marked as ${nextStatus}.`);
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Course update failed.');
    }
  };

  const handleDeleteCourse = (course) => {
    setConfirmState({
      title: 'Delete Course?',
      message: `Delete "${course.title}" and all its materials and enrollments? This cannot be undone.`,
      confirmText: 'Delete Course',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        setMessage('');
        setError('');
        try {
          await axios.delete(`${API_URL}/api/courses/${course.id}`, authHeaders);
          setMessage(`Course "${course.title}" deleted.`);
          loadData();
        } catch (err) {
          setError(err.response?.data?.message || 'Failed to delete course.');
        }
      },
    });
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login/admin');
  };

  const pendingInstructors = instructors.filter((i) => i.status === 'pending');

  return (
    <section className="auth-page">
      <div className="container">
        <div className="dashboard-hero-banner">
          <div>
            <span className="section-label">Admin Dashboard</span>
            <h1>Platform Management</h1>
            <p className="mini-subtext">
              Monitor users, approve instructors, and oversee courses across LearnIT.
            </p>
          </div>
          <div className="dashboard-hero-right">
            <FoxMascot mood="glasses" size={108} className="dashboard-hero-mascot" />
          </div>
        </div>

        {/* Clickable Animated Summary Stats */}
        <div className="stats-grid">
          <button
            type="button"
            className="stat-card stat-card-btn"
            onClick={() => setActiveTab('students')}
          >
            <span className="stat-label">Total Students</span>
            <strong className="stat-value">
              <AnimatedCounter value={stats.totalStudents ?? 0} />
            </strong>
          </button>
          <button
            type="button"
            className="stat-card stat-card-btn"
            onClick={() => setActiveTab('instructors')}
          >
            <span className="stat-label">Total Instructors</span>
            <strong className="stat-value">
              <AnimatedCounter value={stats.totalInstructors ?? 0} />
            </strong>
          </button>
          <button
            type="button"
            className="stat-card stat-card-btn stat-highlight"
            onClick={() => setActiveTab('pending')}
          >
            <span className="stat-label">Pending Instructors</span>
            <strong className="stat-value">
              <AnimatedCounter value={stats.pendingInstructors ?? 0} />
            </strong>
          </button>
          <button
            type="button"
            className="stat-card stat-card-btn"
            onClick={() => setActiveTab('courses')}
          >
            <span className="stat-label">Total Courses</span>
            <strong className="stat-value">
              <AnimatedCounter value={stats.totalCourses ?? 0} />
            </strong>
          </button>
          <button
            type="button"
            className="stat-card stat-card-btn"
            onClick={() => setActiveTab('courses')}
          >
            <span className="stat-label">Published Courses</span>
            <strong className="stat-value">
              <AnimatedCounter value={stats.publishedCourses ?? 0} />
            </strong>
          </button>
          <button
            type="button"
            className="stat-card stat-card-btn"
            onClick={() => setActiveTab('courses')}
          >
            <span className="stat-label">Draft Courses</span>
            <strong className="stat-value">
              <AnimatedCounter value={stats.draftCourses ?? 0} />
            </strong>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="filter-tabs">
          <button
            type="button"
            className={`filter-tab ${activeTab === 'pending' ? 'active' : ''}`}
            onClick={() => setActiveTab('pending')}
          >
            Pending Instructor Requests ({pendingInstructors.length})
          </button>
          <button
            type="button"
            className={`filter-tab ${activeTab === 'instructors' ? 'active' : ''}`}
            onClick={() => setActiveTab('instructors')}
          >
            All Instructors ({instructors.length})
          </button>
          <button
            type="button"
            className={`filter-tab ${activeTab === 'students' ? 'active' : ''}`}
            onClick={() => setActiveTab('students')}
          >
            All Students ({students.length})
          </button>
          <button
            type="button"
            className={`filter-tab ${activeTab === 'courses' ? 'active' : ''}`}
            onClick={() => setActiveTab('courses')}
          >
            All Courses ({courses.length})
          </button>
        </div>

        {message && <div className="success-message">{message}</div>}
        {error && <div className="error-banner">{error}</div>}

        {isLoading ? (
          <div className="loading-mascot-wrap">
            <CatMascot mood="sleep" size={115} />
            <p>Loading dashboard...</p>
          </div>
        ) : activeTab === 'pending' ? (
          pendingInstructors.length === 0 ? (
            <div className="card empty-state-card">
              <p>No pending instructor requests right now.</p>
            </div>
          ) : (
            <div className="instructor-list">
              {pendingInstructors.map((inst) => (
                <article key={inst.id} className="card instructor-review-card">
                  <div className="instructor-card-top">
                    <div className="instructor-mini-profile">
                      <img
                        src={inst.profileImage || '/avatars/avatar-1.svg'}
                        alt={inst.name}
                        className="instructor-photo"
                      />
                      <div>
                        <h3>{inst.name}</h3>
                        <p className="mini-subtext">{inst.email}</p>
                        <p className="mini-subtext">
                          {inst.qualification} &bull; {inst.department} &bull;{' '}
                          {inst.experience || 0} yrs exp
                        </p>
                      </div>
                    </div>
                    <span className="status-badge status-pending">PENDING</span>
                  </div>
                  <div className="instructor-details">
                    <p>
                      <strong>Specialization:</strong> {inst.specialization}
                    </p>
                    {inst.phone && (
                      <p>
                        <strong>Phone:</strong> {inst.phone}
                      </p>
                    )}
                  </div>
                  <div className="approval-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleApproveOrReject(inst.id, 'approve')}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setRejectingId(rejectingId === inst.id ? null : inst.id);
                        setRejectionReason('');
                      }}
                    >
                      Reject
                    </button>
                  </div>
                  {rejectingId === inst.id && (
                    <div className="reject-box">
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Optional rejection reason..."
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() =>
                          handleApproveOrReject(inst.id, 'reject', rejectionReason)
                        }
                      >
                        Confirm Reject
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )
        ) : activeTab === 'instructors' ? (
          <div className="table-card card">
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Instructor</th>
                    <th>Department</th>
                    <th>Qualification</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {instructors.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="empty-state">
                        No instructors registered yet.
                      </td>
                    </tr>
                  ) : (
                    instructors.map((inst) => (
                    <tr key={inst.id}>
                      <td>
                        <strong>{inst.name}</strong>
                        <div className="mini-subtext">{inst.email}</div>
                      </td>
                      <td>{inst.department}</td>
                      <td>{inst.qualification}</td>
                      <td>
                        <span className={`status-badge status-${inst.status}`}>
                          {inst.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          {inst.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() =>
                                  handleApproveOrReject(inst.id, 'approve')
                                }
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() =>
                                  handleApproveOrReject(inst.id, 'reject')
                                }
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {inst.status === 'active' && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() =>
                                handleToggleUserStatus(
                                  'instructor',
                                  inst.id,
                                  'inactive'
                                )
                              }
                            >
                              Deactivate
                            </button>
                          )}
                          {(inst.status === 'inactive' ||
                            inst.status === 'rejected') && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() =>
                                handleToggleUserStatus(
                                  'instructor',
                                  inst.id,
                                  'active'
                                )
                              }
                            >
                              Activate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : activeTab === 'students' ? (
          <div className="table-card card">
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Roll No</th>
                    <th>Department / Year</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {students.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="empty-state">
                        No students registered yet.
                      </td>
                    </tr>
                  ) : (
                    students.map((stud) => (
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
                        <span className={`status-badge status-${stud.status}`}>
                          {stud.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        {stud.status === 'active' ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              handleToggleUserStatus('student', stud.id, 'inactive')
                            }
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              handleToggleUserStatus('student', stud.id, 'active')
                            }
                          >
                            Activate
                          </button>
                        )}
                      </td>
                    </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="table-card card">
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Instructor</th>
                    <th>Category</th>
                    <th>Materials</th>
                    <th>Enrolled</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {courses.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="empty-state">
                        No courses created yet.
                      </td>
                    </tr>
                  ) : (
                    courses.map((course) => (
                      <tr key={course.id}>
                        <td>
                          <strong>{course.title}</strong>
                        </td>
                        <td>{course.instructor?.name || 'Unassigned'}</td>
                        <td>{course.category}</td>
                        <td>{course.materialCount ?? 0}</td>
                        <td>{course.enrolledCount ?? 0}</td>
                        <td>
                          <span className={`status-badge status-${course.status}`}>
                            {course.status.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions">
                            <Link
                              to={`/courses/${course.id}`}
                              className="btn btn-outline btn-sm"
                            >
                              View
                            </Link>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() =>
                                handleToggleCourseStatus(
                                  course.id,
                                  course.status === 'published' ? 'draft' : 'published'
                                )
                              }
                            >
                              {course.status === 'published'
                                ? 'Unpublish'
                                : 'Publish'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteCourse(course)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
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

export default AdminDashboard;
