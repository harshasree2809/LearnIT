import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { downloadCsv } from '../utils/exportCsv';
import { getSavedUser } from '../utils/auth';
import { AnimatedCounter, CatMascot, FoxMascot } from '../components/Mascot';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function StudentDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('browse');
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [publishedCourses, setPublishedCourses] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [analytics, setAnalytics] = useState({
    summary: {
      enrolledCoursesCount: 0,
      completedAssessmentsCount: 0,
      averageScore: 0,
      weakTopicsCount: 0,
    },
    topicAverages: [],
    recentResults: [],
    recommendations: [],
  });

  // Search & filter controls
  const [searchTerm, setSearchTerm] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [topicCourseFilter, setTopicCourseFilter] = useState('');
  const [analyticsSection, setAnalyticsSection] = useState('topics'); // 'topics' | 'recommendations' | 'history'

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const token = localStorage.getItem('token');
  const savedUser = getSavedUser();
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const hasLoadedRef = useRef(false);

  const loadData = useCallback(async () => {
    if (!hasLoadedRef.current) setIsLoading(true);
    setError('');
    try {
      const [enrolledRes, publishedRes, instRes, analyticsRes] =
        await Promise.all([
          axios.get(`${API_URL}/api/courses/enrolled/my`, authHeaders),
          axios.get(`${API_URL}/api/courses/published`, authHeaders),
          axios.get(`${API_URL}/api/courses/instructors/active`),
          axios.get(`${API_URL}/api/analytics/student`, authHeaders),
        ]);
      setEnrolledCourses(enrolledRes.data.courses);
      setPublishedCourses(publishedRes.data.courses);
      setInstructors(instRes.data.instructors);
      setAnalytics(analyticsRes.data);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login/student');
        return;
      }
      setError(
        err.response?.data?.message ||
          'Unable to connect to the backend server. Please refresh or try again.'
      );
    } finally {
      hasLoadedRef.current = true;
      setIsLoading(false);
    }
  }, [navigate, token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEnroll = async (courseId) => {
    setMessage('');
    setError('');
    try {
      const res = await axios.post(
        `${API_URL}/api/courses/${courseId}/enroll`,
        {},
        authHeaders
      );
      setMessage(res.data.message);
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to enroll.');
    }
  };

  const handleExportResults = () => {
    downloadCsv(
      'my-assessment-results.csv',
      ['Assessment', 'Course', 'Type', 'Score', 'Total', 'Percentage', 'Status', 'Date'],
      analytics.recentResults.map((r) => [
        r.assessmentTitle,
        r.courseTitle,
        r.assessmentType,
        r.score,
        r.totalQuestions,
        `${r.percentage}%`,
        r.passed ? 'Passed' : 'Failed',
        new Date(r.submittedAt).toLocaleDateString(),
      ])
    );
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login/student');
  };

  // Distinct categories for filter dropdown
  const categories = Array.from(
    new Set(publishedCourses.map((c) => c.category).filter(Boolean))
  );

  // Client-side instant filtering over published courses
  const filteredPublishedCourses = publishedCourses.filter((course) => {
    const matchesSearch =
      !searchTerm.trim() ||
      course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLevel = !levelFilter || course.level === levelFilter;
    const matchesCategory = !categoryFilter || course.category === categoryFilter;
    return matchesSearch && matchesLevel && matchesCategory;
  });

  return (
    <section className="auth-page">
      <div className="container">
        <div className="dashboard-hero-banner">
          <div>
            <span className="section-label">Student Dashboard</span>
            <h1>Welcome, {savedUser?.name}</h1>
            <p className="mini-subtext">
              {savedUser?.rollNumber} &bull; {savedUser?.department} &bull;{' '}
              {savedUser?.yearOfStudy}
            </p>
          </div>
          <div className="dashboard-hero-right">
            <FoxMascot mood="glasses" size={108} className="dashboard-hero-mascot" />
          </div>
        </div>

        {/* Real Animated Summary Stats from MongoDB */}
        <div className="stats-grid stats-grid-4">
          <div className="stat-card">
            <span className="stat-label">Enrolled Courses</span>
            <strong className="stat-value">
              <AnimatedCounter value={analytics.summary.enrolledCoursesCount} />
            </strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Assessments Taken</span>
            <strong className="stat-value">
              <AnimatedCounter value={analytics.summary.completedAssessmentsCount} />
            </strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Average Score</span>
            <strong className="stat-value">
              <AnimatedCounter value={analytics.summary.averageScore} suffix="%" />
            </strong>
          </div>
          <div
            className={`stat-card ${
              analytics.summary.weakTopicsCount > 0 ? 'stat-highlight' : ''
            }`}
          >
            <span className="stat-label">Weak Topics (&lt;50%)</span>
            <strong className="stat-value">
              <AnimatedCounter value={analytics.summary.weakTopicsCount} />
            </strong>
          </div>
        </div>

        <div className="filter-tabs">
          <button
            type="button"
            className={`filter-tab ${activeTab === 'browse' ? 'active' : ''}`}
            onClick={() => setActiveTab('browse')}
          >
            Browse Courses ({publishedCourses.length})
          </button>
          <button
            type="button"
            className={`filter-tab ${activeTab === 'enrolled' ? 'active' : ''}`}
            onClick={() => setActiveTab('enrolled')}
          >
            My Enrolled Courses (
            {enrolledCourses.filter((c) => !c.isCompleted).length})
          </button>
          <button
            type="button"
            className={`filter-tab ${activeTab === 'completed' ? 'active' : ''}`}
            onClick={() => setActiveTab('completed')}
          >
            Completed Courses (
            {enrolledCourses.filter((c) => c.isCompleted).length})
          </button>
          <button
            type="button"
            className={`filter-tab ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            My Analytics &amp; Scores ({analytics.recentResults.length})
          </button>
          <button
            type="button"
            className={`filter-tab ${activeTab === 'instructors' ? 'active' : ''}`}
            onClick={() => setActiveTab('instructors')}
          >
            Approved Instructors ({instructors.length})
          </button>
        </div>

        {message && <div className="success-message">{message}</div>}
        {error && <div className="error-banner">{error}</div>}

        {isLoading ? (
          <div className="loading-mascot-wrap">
            <CatMascot mood="sleep" size={115} />
            <p>Loading your learning journey...</p>
          </div>
        ) : activeTab === 'browse' ? (
          <>
            {/* Search & Filter Bar */}
            <div className="filter-bar">
              <input
                type="text"
                className="form-input"
                placeholder="Search courses by title, category, or keyword..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <select
                className="form-input filter-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                className="form-input filter-select"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
              >
                <option value="">All Levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            {filteredPublishedCourses.length === 0 ? (
              <div className="card empty-state-card">
                <p>No courses match your search/filter.</p>
              </div>
            ) : (
              <div className="grid-2">
                {filteredPublishedCourses.map((course) => (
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
                        <p className="mini-subtext">
                          By {course.instructor?.name || 'Instructor'}
                        </p>
                      </div>
                      {course.isEnrolled && (
                        <span className="status-badge status-active">
                          ENROLLED
                        </span>
                      )}
                    </div>
                    <p>{course.description}</p>
                    <p className="mini-subtext">
                      {course.topicCount || 0}{' '}
                      {(course.topicCount || 0) === 1 ? 'topic' : 'topics'} &bull;{' '}
                      {course.materialCount || 0}{' '}
                      {(course.materialCount || 0) === 1
                        ? 'material'
                        : 'materials'}
                    </p>
                    <div className="approval-actions">
                      {course.isEnrolled ? (
                        <Link
                          to={`/courses/${course.id}`}
                          className="btn btn-primary btn-sm"
                        >
                          Open Course Materials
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
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        ) : activeTab === 'enrolled' ? (
          enrolledCourses.filter((c) => !c.isCompleted).length === 0 ? (
            <div className="card empty-state-card">
              <p>
                {enrolledCourses.some((c) => c.isCompleted)
                  ? 'All your enrolled courses are completed! Check the "Completed Courses" tab for your certificates.'
                  : 'You are not enrolled in any courses yet. Browse published courses to get started!'}
              </p>
            </div>
          ) : (
            <div className="grid-2">
              {enrolledCourses
                .filter((c) => !c.isCompleted)
                .map((course) => (
                  <article key={course.id} className="card course-card">
                    <span className="mini-subtext">
                      {course.category} &bull;{' '}
                      <span className="level-badge">
                        {course.level || 'Beginner'}
                      </span>
                    </span>
                    <h3>{course.title}</h3>
                    <p className="mini-subtext">
                      Instructor: {course.instructor?.name || 'Unassigned'}
                    </p>
                    <p>{course.description}</p>
                    <p className="mini-subtext">
                      {course.topicCount || 0}{' '}
                      {(course.topicCount || 0) === 1 ? 'topic' : 'topics'} &bull;{' '}
                      {course.materialCount || 0}{' '}
                      {(course.materialCount || 0) === 1
                        ? 'material'
                        : 'materials'}{' '}
                      available
                    </p>
                    <div className="course-progress-inline">
                      <div className="course-progress-header">
                        <span>Progress</span>
                        <strong>
                          {course.progressPercentage ?? 0}% (
                          {course.completedCount ?? 0}/{course.topicCount ?? 0})
                        </strong>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${course.progressPercentage ?? 0}%` }}
                        />
                      </div>
                    </div>
                    <div className="approval-actions">
                      <Link
                        to={`/courses/${course.id}`}
                        className="btn btn-primary btn-sm"
                      >
                        Continue Learning
                      </Link>
                    </div>
                  </article>
                ))}
            </div>
          )
        ) : activeTab === 'completed' ? (
          enrolledCourses.filter((c) => c.isCompleted).length === 0 ? (
            <div className="card empty-state-card">
              <p>
                No completed courses yet. Finish all topics, pass every topic
                quiz, and pass the Final Assessment to move a course here and
                unlock your certificate!
              </p>
            </div>
          ) : (
            <div className="grid-2">
              {enrolledCourses
                .filter((c) => c.isCompleted)
                .map((course) => (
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
                        <p className="mini-subtext">
                          Instructor: {course.instructor?.name || 'Unassigned'}
                        </p>
                      </div>
                      <span className="status-badge status-active">
                        &#10003; COMPLETED
                      </span>
                    </div>
                    <p>{course.description}</p>
                    {course.finalResult && (
                      <p className="mini-subtext" style={{ color: '#047857', fontWeight: 600 }}>
                        Final Score: {course.finalResult.percentage}% (
                        {course.finalResult.score}/
                        {course.finalResult.totalQuestions}) &bull; Completed{' '}
                        {new Date(course.finalResult.submittedAt).toLocaleDateString()}
                      </p>
                    )}
                    <div className="course-progress-inline">
                      <div className="course-progress-header">
                        <span>Course Progress</span>
                        <strong>
                          100% ({course.topicCount ?? 0}/{course.topicCount ?? 0})
                        </strong>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: '100%' }} />
                      </div>
                    </div>
                    <div className="approval-actions">
                      {course.finalAssessmentId && (
                        <Link
                          to={`/assessments/${course.finalAssessmentId}/take`}
                          className="btn btn-primary btn-sm"
                        >
                          &#127942; Download Certificate
                        </Link>
                      )}
                      <Link
                        to={`/courses/${course.id}`}
                        className="btn btn-outline btn-sm"
                      >
                        Open Topics &amp; Review
                      </Link>
                    </div>
                  </article>
                ))}
            </div>
          )
        ) : activeTab === 'analytics' ? (
          (() => {
            const topicCourses = Array.from(
              new Map(
                analytics.topicAverages
                  .filter((tp) => tp.courseId && tp.courseTitle)
                  .map((tp) => [tp.courseId, tp.courseTitle])
              ).entries()
            );
            const visibleTopics = topicCourseFilter
              ? analytics.topicAverages.filter(
                  (tp) => tp.courseId === topicCourseFilter
                )
              : analytics.topicAverages;
            const visibleRecs = topicCourseFilter
              ? analytics.recommendations.filter(
                  (rec) => String(rec.course?._id || '') === topicCourseFilter
                )
              : analytics.recommendations;
            const visibleResults = topicCourseFilter
              ? analytics.recentResults.filter(
                  (r) => String(r.courseId || '') === topicCourseFilter
                )
              : analytics.recentResults;

            return (
              <div className="analytics-shell">
                {/* Sleek Sub-Tabs + Course Filter Toolbar */}
                <div className="analytics-toolbar">
                  <div className="analytics-subtabs" role="tablist">
                    <button
                      type="button"
                      className={`analytics-subtab ${analyticsSection === 'topics' ? 'active' : ''}`}
                      onClick={() => setAnalyticsSection('topics')}
                    >
                      Topics ({visibleTopics.length})
                    </button>
                    <button
                      type="button"
                      className={`analytics-subtab ${analyticsSection === 'recommendations' ? 'active' : ''}`}
                      onClick={() => setAnalyticsSection('recommendations')}
                    >
                      Recommendations ({visibleRecs.length})
                    </button>
                    <button
                      type="button"
                      className={`analytics-subtab ${analyticsSection === 'history' ? 'active' : ''}`}
                      onClick={() => setAnalyticsSection('history')}
                    >
                      Score History ({visibleResults.length})
                    </button>
                  </div>

                  <div className="analytics-toolbar-right">
                    {topicCourses.length > 0 && (
                      <select
                        className="form-input analytics-course-select"
                        value={topicCourseFilter}
                        onChange={(e) => setTopicCourseFilter(e.target.value)}
                        aria-label="Filter analytics by course"
                      >
                        <option value="">All Courses ({topicCourses.length})</option>
                        {topicCourses.map(([id, title]) => (
                          <option key={id} value={id}>
                            {title}
                          </option>
                        ))}
                      </select>
                    )}
                    {analyticsSection === 'history' &&
                      visibleResults.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={handleExportResults}
                        >
                          Export CSV
                        </button>
                      )}
                  </div>
                </div>

                {/* VIEW 1: Topic-Wise Performance (clean 2-column grid) */}
                {analyticsSection === 'topics' && (
                  <div className="card analytics-panel">
                    {visibleTopics.length === 0 ? (
                      <p className="mini-subtext">
                        Take a quiz or assessment to see your topic-wise strengths
                        and weak areas.
                      </p>
                    ) : (
                      <div className="topic-grid-2">
                        {visibleTopics.map((tp) => {
                          const isWeak = tp.percentage < 50;
                          const isMastered = tp.percentage >= 80;
                          const tierClass = isWeak
                            ? 'tier-weak'
                            : isMastered
                              ? 'tier-mastered'
                              : 'tier-improve';
                          const tierLabel = isWeak
                            ? 'Needs Review'
                            : isMastered
                              ? 'Mastered'
                              : 'Improving';

                          return (
                            <div
                              key={`${tp.courseId || 'c'}-${tp.topic}`}
                              className={`topic-tile ${tierClass}`}
                            >
                              <div className="topic-tile-top">
                                <strong className="topic-tile-name">
                                  {tp.topic}
                                </strong>
                                <span className={`topic-tile-pct ${tierClass}`}>
                                  {tp.percentage}%
                                </span>
                              </div>
                              <div className="topic-tile-meta">
                                <div className="topic-tile-badges">
                                  {tp.courseTitle &&
                                    (tp.courseId ? (
                                      <Link
                                        to={`/courses/${tp.courseId}`}
                                        className="topic-course-badge"
                                      >
                                        {tp.courseTitle}
                                      </Link>
                                    ) : (
                                      <span className="topic-course-badge">
                                        {tp.courseTitle}
                                      </span>
                                    ))}
                                  <span className={`topic-tier-pill ${tierClass}`}>
                                    {tierLabel}
                                  </span>
                                </div>
                                <span className="topic-tile-frac">
                                  {tp.correct}/{tp.total} correct
                                </span>
                              </div>
                              <div className="progress-track">
                                <div
                                  className="progress-fill"
                                  style={{
                                    width: `${tp.percentage}%`,
                                    background: isWeak
                                      ? 'linear-gradient(90deg, #ef4444, #f97316)'
                                      : isMastered
                                        ? 'linear-gradient(90deg, #10b981, #059669)'
                                        : 'linear-gradient(90deg, #6366f1, #3b82f6)',
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* VIEW 2: Personalized Recommendations (aligned 2-column cards) */}
                {analyticsSection === 'recommendations' && (
                  <div className="card analytics-panel">
                    {visibleRecs.length === 0 ? (
                      <p className="mini-subtext">
                        No recommendations for this course yet. Take a quiz to get
                        personalized study tips!
                      </p>
                    ) : (
                      <div className="rec-grid-2">
                        {visibleRecs.map((rec) => {
                          const tier =
                            rec.tier ||
                            (rec.percentage < 50
                              ? 'needs_review'
                              : rec.percentage >= 80
                                ? 'mastered'
                                : 'improve');
                          const badgeText =
                            tier === 'needs_review'
                              ? 'Needs Review'
                              : tier === 'mastered'
                                ? 'Mastered'
                                : 'Keep Improving';
                          const badgeClass =
                            tier === 'needs_review'
                              ? 'tier-weak'
                              : tier === 'mastered'
                                ? 'tier-mastered'
                                : 'tier-improve';

                          return (
                            <article
                              key={rec._id}
                              className={`rec-tile ${badgeClass}`}
                            >
                              <div className="rec-tile-top">
                                <div className="rec-tile-heading">
                                  <strong>{rec.topic}</strong>
                                  <span className={`topic-tile-pct ${badgeClass}`}>
                                    {rec.percentage}%
                                  </span>
                                </div>
                                {rec.course?._id && (
                                  <Link
                                    to={`/courses/${rec.course._id}`}
                                    className="rec-review-link"
                                  >
                                    Review &rarr;
                                  </Link>
                                )}
                              </div>
                              <div className="topic-tile-badges" style={{ marginBottom: '8px' }}>
                                {rec.course?.title && (
                                  <span className="topic-course-badge">
                                    {rec.course.title}
                                  </span>
                                )}
                                <span className={`topic-tier-pill ${badgeClass}`}>
                                  {badgeText}
                                </span>
                              </div>
                              <p className="rec-tile-msg">{rec.message}</p>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* VIEW 3: Assessment Score History Table */}
                {analyticsSection === 'history' && (
                  <div className="card table-card">
                    <div className="table-wrapper">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Assessment</th>
                            <th>Course</th>
                            <th>Score</th>
                            <th>Status</th>
                            <th>Date</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleResults.length === 0 ? (
                            <tr>
                              <td colSpan="6" className="empty-state">
                                No assessments submitted yet.
                              </td>
                            </tr>
                          ) : (
                            visibleResults.map((r) => (
                              <tr key={r.id}>
                                <td>
                                  <strong>{r.assessmentTitle}</strong>
                                  <div className="mini-subtext">
                                    {r.assessmentType.toUpperCase()}
                                  </div>
                                </td>
                                <td>{r.courseTitle}</td>
                                <td>
                                  {r.score}/{r.totalQuestions} ({r.percentage}%)
                                </td>
                                <td>
                                  <span
                                    className={`status-badge ${
                                      r.passed ? 'status-active' : 'status-rejected'
                                    }`}
                                  >
                                    {r.passed ? 'PASSED' : 'FAILED'}
                                  </span>
                                </td>
                                <td>
                                  {new Date(r.submittedAt).toLocaleDateString()}
                                </td>
                                <td>
                                  {r.assessmentId && (
                                    <Link
                                      to={`/assessments/${r.assessmentId}/take`}
                                      className={`btn btn-sm ${
                                        r.assessmentType === 'final' && r.passed
                                          ? 'btn-primary'
                                          : 'btn-outline'
                                      }`}
                                    >
                                      {r.assessmentType === 'final' && r.passed
                                        ? 'Certificate'
                                        : 'View'}
                                    </Link>
                                  )}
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
            );
          })()
        ) : (
          <div>
            <div style={{ marginBottom: '16px', textAlign: 'right' }}>
              <Link to="/instructors" className="btn btn-primary btn-sm">
                View Full Ranked Leaderboard &amp; Courses &rarr;
              </Link>
            </div>
            <div className="grid-2">
              {instructors.map((inst) => (
                <article key={inst.id} className="card instructor-public-card">
                  <div className="instructor-mini-profile">
                    <img
                      src={inst.profileImage || '/avatars/avatar-1.svg'}
                      alt={inst.name}
                      className="instructor-photo"
                    />
                    <div>
                      <h3>{inst.name}</h3>
                      <p className="mini-subtext">
                        {inst.qualification} &bull; {inst.department}
                      </p>
                      <p className="mini-subtext">
                        {inst.experience || 0} years experience
                      </p>
                    </div>
                  </div>
                  <p>
                    <strong>Specialization:</strong> {inst.specialization}
                  </p>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default StudentDashboard;
