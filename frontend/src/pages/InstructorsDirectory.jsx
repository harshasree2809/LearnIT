import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function InstructorsDirectory() {
  const [instructors, setInstructors] = useState([]);
  const [enrolledIds, setEnrolledIds] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const token = localStorage.getItem('token');
  const savedUser = (() => {
    try {
      return token ? JSON.parse(localStorage.getItem('user') || 'null') : null;
    } catch {
      return null;
    }
  })();
  const isStudent = savedUser?.role === 'student';

  const loadDirectory = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const rankedRes = await axios.get(
        `${API_URL}/api/courses/instructors/ranked`
      );
      setInstructors(rankedRes.data.instructors);

      if (isStudent && token) {
        const enrolledRes = await axios.get(
          `${API_URL}/api/courses/enrolled/my`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setEnrolledIds(new Set(enrolledRes.data.courses.map((c) => c.id)));
      }
    } catch {
      setError('Unable to load instructors directory.');
    } finally {
      setIsLoading(false);
    }
  }, [isStudent, token]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const handleEnroll = async (courseId) => {
    setMessage('');
    setError('');
    try {
      const res = await axios.post(
        `${API_URL}/api/courses/${courseId}/enroll`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage(res.data.message);
      loadDirectory();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to enroll.');
    }
  };

  const filteredInstructors = instructors.filter((inst) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      inst.name.toLowerCase().includes(q) ||
      inst.department.toLowerCase().includes(q) ||
      inst.specialization.toLowerCase().includes(q) ||
      inst.courses.some((c) => c.title.toLowerCase().includes(q))
    );
  });

  return (
    <section className="auth-page">
      <div className="container">
        <div className="page-header-row">
          <div>
            <span className="section-label">Top Educators</span>
            <h1>Instructors &amp; Published Courses</h1>
            <p style={{ color: 'var(--text-body)' }}>
              Ranked automatically by total student enrollments across all published courses.
            </p>
          </div>
          {isStudent && (
            <Link to="/student/dashboard" className="btn btn-secondary btn-sm">
              &larr; Back to Dashboard
            </Link>
          )}
        </div>

        <div className="filter-bar">
          <input
            type="text"
            className="form-input"
            placeholder="Search by instructor name, specialization, department, or course title..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {message && <div className="success-message">{message}</div>}
        {error && <div className="error-banner">{error}</div>}

        {isLoading ? (
          <p className="empty-state">Loading instructors...</p>
        ) : filteredInstructors.length === 0 ? (
          <div className="card empty-state-card">
            <p>No instructors match your search.</p>
          </div>
        ) : (
          <div className="instructor-list">
            {filteredInstructors.map((inst) => {
              const isTop = inst.rank === 1 && inst.totalEnrollments > 0;
              return (
                <article
                  key={inst.id}
                  className={`card instructor-rank-card ${
                    isTop ? 'top-instructor-card' : ''
                  }`}
                >
                  <div className="instructor-card-top">
                    <div className="instructor-mini-profile">
                      <div className={`rank-badge ${isTop ? 'rank-top' : ''}`}>
                        #{inst.rank}
                      </div>
                      <img
                        src={inst.profileImage || '/avatars/avatar-1.svg'}
                        alt={inst.name}
                        className="instructor-photo"
                      />
                      <div>
                        <div className="topic-header">
                          <h2 style={{ fontSize: '1.25rem' }}>{inst.name}</h2>
                          {isTop && (
                            <span className="top-tag">Top Instructor</span>
                          )}
                        </div>
                        <p className="mini-subtext">
                          {inst.qualification} &bull; {inst.department} &bull;{' '}
                          {inst.experience} yrs exp
                        </p>
                        <p className="mini-subtext">
                          Specialization: <strong>{inst.specialization}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="rank-stats">
                      <div className="rank-stat-box">
                        <strong>{inst.totalEnrollments}</strong>
                        <span>Total Enrolled</span>
                      </div>
                      <div className="rank-stat-box">
                        <strong>{inst.publishedCoursesCount}</strong>
                        <span>
                          {inst.publishedCoursesCount === 1
                            ? 'Course'
                            : 'Courses'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* All published courses by this instructor */}
                  <div className="instructor-courses-section">
                    <p className="form-section-title" style={{ marginTop: 0 }}>
                      Published Courses ({inst.courses.length})
                    </p>
                    {inst.courses.length === 0 ? (
                      <p className="mini-subtext">
                        No published courses from this instructor yet.
                      </p>
                    ) : (
                      <div className="instructor-courses-grid">
                        {inst.courses.map((course) => {
                          const isEnrolled = enrolledIds.has(course.id);
                          return (
                            <div key={course.id} className="mini-course-card">
                              <div>
                                <div className="topic-header">
                                  <span className="level-badge">
                                    {course.level}
                                  </span>
                                  <span className="mini-subtext">
                                    {course.enrolledCount} enrolled
                                  </span>
                                </div>
                                <h3 style={{ marginTop: '6px', fontSize: '1rem' }}>
                                  {course.title}
                                </h3>
                                <p className="mini-subtext">
                                  {course.category} &bull; {course.topicCount}{' '}
                                  {course.topicCount === 1 ? 'topic' : 'topics'}
                                </p>
                              </div>

                              <div className="table-actions" style={{ marginTop: '10px' }}>
                                {isStudent ? (
                                  isEnrolled ? (
                                    <Link
                                      to={`/courses/${course.id}`}
                                      className="btn btn-completed btn-sm"
                                    >
                                      &#10003; Open Course
                                    </Link>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        onClick={() => handleEnroll(course.id)}
                                      >
                                        Enroll Now
                                      </button>
                                      <Link
                                        to={`/courses/${course.id}`}
                                        className="btn btn-outline btn-sm"
                                      >
                                        Preview
                                      </Link>
                                    </>
                                  )
                                ) : (
                                  <Link
                                    to={token ? `/courses/${course.id}` : '/login/student'}
                                    className="btn btn-outline btn-sm"
                                  >
                                    View Course
                                  </Link>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default InstructorsDirectory;
