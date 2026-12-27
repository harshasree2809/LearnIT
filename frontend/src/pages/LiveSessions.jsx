import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { getSavedUser } from '../utils/auth';
import ConfirmModal from '../components/ConfirmModal';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const emptyForm = {
  title: '',
  topic: '',
  description: '',
  scheduledAt: '',
  durationMinutes: 45,
  platform: 'YouTube Live',
  meetingUrl: '',
};

const formatDateTime = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
};

function LiveSessions() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [filter, setFilter] = useState('all'); // all | live | upcoming | ended
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [confirmState, setConfirmState] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const token = localStorage.getItem('token');
  const savedUser = getSavedUser();
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };
  const isInstructor = savedUser?.role === 'instructor';

  const hasLoadedRef = useRef(false);

  const loadSessions = useCallback(async () => {
    if (!hasLoadedRef.current) setIsLoading(true);
    setError('');
    try {
      const res = await axios.get(`${API_URL}/api/live-sessions`, authHeaders);
      setSessions(res.data.sessions);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'Unable to load live sessions.');
    } finally {
      hasLoadedRef.current = true;
      setIsLoading(false);
    }
  }, [navigate, token]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleCreateSession = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (
      !formData.title.trim() ||
      !formData.topic.trim() ||
      !formData.scheduledAt ||
      !formData.meetingUrl.trim()
    ) {
      setError('Title, topic, date & time, and live link are required.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await axios.post(
        `${API_URL}/api/live-sessions`,
        formData,
        authHeaders
      );
      setMessage(res.data.message);
      setFormData(emptyForm);
      setShowForm(false);
      loadSessions();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to schedule live session.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (sessionId, nextStatus) => {
    setMessage('');
    setError('');
    try {
      await axios.patch(
        `${API_URL}/api/live-sessions/${sessionId}`,
        { status: nextStatus },
        authHeaders
      );
      setMessage(
        nextStatus === 'live'
          ? 'Session is now LIVE for all students!'
          : nextStatus === 'ended'
            ? 'Session marked as ended.'
            : 'Session moved back to upcoming.'
      );
      loadSessions();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update session status.');
    }
  };

  const handleDelete = (sessionId) => {
    setConfirmState({
      title: 'Delete Live Session?',
      message: 'Remove this live session for all students?',
      confirmText: 'Delete Session',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        setMessage('');
        setError('');
        try {
          await axios.delete(`${API_URL}/api/live-sessions/${sessionId}`, authHeaders);
          setMessage('Live session deleted.');
          loadSessions();
        } catch (err) {
          setError(err.response?.data?.message || 'Failed to delete session.');
        }
      },
    });
  };

  const filteredSessions =
    filter === 'all' ? sessions : sessions.filter((s) => s.status === filter);

  return (
    <section className="auth-page">
      <div className="container">
        <div className="page-header-row">
          <div>
            <span className="section-label">Open to All Students</span>
            <h1>Live Sessions &amp; Q&amp;A</h1>
            <p style={{ color: 'var(--text-body)' }}>
              Join live talks, Q&amp;A calls, and topic walkthroughs from instructors — no enrollment required.
            </p>
          </div>
          {isInstructor && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowForm(!showForm)}
            >
              {showForm ? 'Close Form' : '+ Schedule Live Session'}
            </button>
          )}
        </div>

        {message && <div className="success-message">{message}</div>}
        {error && <div className="error-banner">{error}</div>}

        {/* Schedule Live Session Form (Instructors only) */}
        {isInstructor && showForm && (
          <div className="card create-course-card">
            <h2 style={{ marginBottom: '14px' }}>Schedule Open Live Session</h2>
            <p className="mini-subtext" style={{ marginBottom: '16px' }}>
              Share a YouTube Live, Google Meet, or Zoom link. Students can join directly and ask questions in live chat.
            </p>
            <form onSubmit={handleCreateSession}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label htmlFor="live-title">Session Title *</label>
                  <input
                    id="live-title"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Career Guidance & Interview Tips"
                    value={formData.title}
                    onChange={(e) =>
                      setFormData({ ...formData, title: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="live-topic">Topic *</label>
                  <input
                    id="live-topic"
                    type="text"
                    className="form-input"
                    placeholder="e.g. AI Trends / Real-life Tech Skills"
                    value={formData.topic}
                    onChange={(e) =>
                      setFormData({ ...formData, topic: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="live-date">Date &amp; Time *</label>
                  <input
                    id="live-date"
                    type="datetime-local"
                    className="form-input"
                    value={formData.scheduledAt}
                    onChange={(e) =>
                      setFormData({ ...formData, scheduledAt: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="live-duration">Duration (minutes)</label>
                  <input
                    id="live-duration"
                    type="number"
                    min="5"
                    className="form-input"
                    value={formData.durationMinutes}
                    onChange={(e) =>
                      setFormData({ ...formData, durationMinutes: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="live-platform">Platform</label>
                  <select
                    id="live-platform"
                    className="form-input"
                    value={formData.platform}
                    onChange={(e) =>
                      setFormData({ ...formData, platform: e.target.value })
                    }
                  >
                    <option value="YouTube Live">YouTube Live</option>
                    <option value="Google Meet">Google Meet</option>
                    <option value="Zoom">Zoom</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="live-url">Live Stream / Call Link *</label>
                  <input
                    id="live-url"
                    type="url"
                    className="form-input"
                    placeholder="https://youtube.com/live/... or https://meet.google.com/..."
                    value={formData.meetingUrl}
                    onChange={(e) =>
                      setFormData({ ...formData, meetingUrl: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="live-desc">What will you explain? (optional)</label>
                <textarea
                  id="live-desc"
                  rows="3"
                  className="form-input form-textarea"
                  placeholder="Share a quick summary so students know what to prepare and ask in live chat..."
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={isSaving}>
                {isSaving ? 'Publishing...' : 'Publish Live Session'}
              </button>
            </form>
          </div>
        )}

        {/* Filter tabs */}
        <div className="filter-tabs">
          {['all', 'live', 'upcoming', 'ended'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`filter-tab ${filter === tab ? 'active' : ''}`}
              onClick={() => setFilter(tab)}
            >
              {tab === 'live'
                ? `Live Now (${sessions.filter((s) => s.status === 'live').length})`
                : tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {isLoading ? (
          <p className="empty-state">Loading live sessions...</p>
        ) : filteredSessions.length === 0 ? (
          <div className="card empty-state-card">
            <p>
              {isInstructor
                ? 'No live sessions here yet. Click "+ Schedule Live Session" to share one with all students.'
                : 'No live sessions scheduled right now. Check back soon!'}
            </p>
          </div>
        ) : (
          <div className="grid-2">
            {filteredSessions.map((session) => (
              <article
                key={session.id}
                className={`card course-card ${
                  session.status === 'live' ? 'live-session-card' : ''
                }`}
              >
                <div className="instructor-card-top">
                  <div className="instructor-mini-profile">
                    <img
                      src={session.instructor?.profileImage || '/avatars/avatar-1.svg'}
                      alt={session.instructor?.name}
                      className="mini-avatar"
                    />
                    <div>
                      <strong>{session.instructor?.name || 'Instructor'}</strong>
                      <p className="mini-subtext">
                        {session.instructor?.department || 'LearnIT'}
                      </p>
                    </div>
                  </div>
                  {session.status === 'live' ? (
                    <span className="live-badge">
                      <span className="live-dot" /> LIVE NOW
                    </span>
                  ) : (
                    <span
                      className={`status-badge ${
                        session.status === 'upcoming'
                          ? 'status-pending'
                          : 'status-inactive'
                      }`}
                      style={{ marginBottom: 0 }}
                    >
                      {session.status.toUpperCase()}
                    </span>
                  )}
                </div>

                <div>
                  <span className="skill-tag">{session.topic}</span>
                  <span className="level-badge" style={{ marginLeft: '8px' }}>
                    {session.platform}
                  </span>
                  <h3 style={{ marginTop: '8px' }}>{session.title}</h3>
                  {session.description && (
                    <p style={{ marginTop: '6px' }}>{session.description}</p>
                  )}
                </div>

                <p className="mini-subtext">
                  <strong>{formatDateTime(session.scheduledAt)}</strong> &bull;{' '}
                  {session.durationMinutes} mins
                </p>

                <div className="approval-actions">
                  {session.status !== 'ended' && (
                    <a
                      href={session.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-primary btn-sm"
                    >
                      {session.status === 'live'
                        ? 'Join Live Chat'
                        : 'Open Live Link'}
                    </a>
                  )}
                  {session.canManage && (
                    <>
                      {session.status === 'upcoming' && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleStatusChange(session.id, 'live')}
                        >
                          Go Live
                        </button>
                      )}
                      {session.status === 'live' && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleStatusChange(session.id, 'ended')}
                        >
                          End Session
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(session.id)}
                      >
                        Delete
                      </button>
                    </>
                  )}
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

export default LiveSessions;
