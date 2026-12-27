import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { getSavedUser } from '../utils/auth';
import { CatMascot } from '../components/Mascot';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const getInitials = (name = '') => {
  const clean = name.replace(/^(prof\.|dr\.|mr\.|mrs\.|ms\.)\s+/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const Icons = {
  megaphone: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11v3a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 5a9 9 0 0 1 0 14" />
    </svg>
  ),
  book: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  ),
  send: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  ),
  search: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
};

function Messages() {
  const navigate = useNavigate();
  const [contacts, setContacts] = useState({ courses: [], people: [] });
  const [searchQuery, setSearchQuery] = useState('');
  const [activeChannel, setActiveChannel] = useState({
    scope: 'all',
    courseId: null,
    targetId: null,
    title: 'All Users (Announcements)',
    subtitle: 'Platform-wide announcements',
    kind: 'all',
    role: null,
    profileImage: null,
  });
  const [messages, setMessages] = useState([]);
  const [draftText, setDraftText] = useState('');
  const [error, setError] = useState('');
  const [isLoadingContacts, setIsLoadingContacts] = useState(true);
  const [isSending, setIsSending] = useState(false);

  const messagesContainerRef = useRef(null);
  const token = localStorage.getItem('token');
  const savedUser = getSavedUser();
  const role = savedUser?.role;
  const isAdmin = role === 'admin';
  const isInstructor = role === 'instructor';
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  // Load sidebar channels/contacts
  useEffect(() => {
    const loadContacts = async () => {
      setIsLoadingContacts(true);
      try {
        const res = await axios.get(`${API_URL}/api/messages/contacts`, authHeaders);
        setContacts(res.data);
      } catch (err) {
        if (err.response?.status === 401 || err.response?.status === 403) {
          navigate('/login');
          return;
        }
        setError('Unable to load contacts.');
      } finally {
        setIsLoadingContacts(false);
      }
    };
    loadContacts();
  }, [navigate, token]);

  // Load active conversation messages
  const loadMessages = useCallback(async () => {
    try {
      const params = { scope: activeChannel.scope };
      if (activeChannel.courseId) params.courseId = activeChannel.courseId;
      if (activeChannel.targetId) params.targetId = activeChannel.targetId;

      const res = await axios.get(`${API_URL}/api/messages`, {
        ...authHeaders,
        params,
      });
      setMessages(res.data.messages);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load messages.');
    }
  }, [activeChannel, token]);

  useEffect(() => {
    setError('');
    loadMessages();
    const interval = setInterval(loadMessages, 5000);
    return () => clearInterval(interval);
  }, [loadMessages]);

  // Scroll ONLY inside the message container — never jump the browser window
  useEffect(() => {
    const box = messagesContainerRef.current;
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
  }, [messages.length, activeChannel.scope, activeChannel.courseId, activeChannel.targetId]);

  const handleSend = async (event) => {
    event.preventDefault();
    if (!draftText.trim() || isSending) return;

    setError('');
    setIsSending(true);
    try {
      const res = await axios.post(
        `${API_URL}/api/messages`,
        {
          scope: activeChannel.scope,
          courseId: activeChannel.courseId,
          targetId: activeChannel.targetId,
          text: draftText.trim(),
        },
        authHeaders
      );
      setMessages((prev) => [...prev, res.data.message]);
      setDraftText('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send message.');
    } finally {
      setIsSending(false);
    }
  };

  const isSelected = (scope, id = null) => {
    if (activeChannel.scope !== scope) return false;
    if (scope === 'all') return true;
    if (scope === 'course') return activeChannel.courseId === id;
    return activeChannel.targetId === id;
  };

  // Admin & Instructors can broadcast announcements; everyone can chat in allowed courses & direct threads
  const canSendHere = isAdmin || isInstructor || activeChannel.scope !== 'all';

  const q = searchQuery.trim().toLowerCase();
  const filteredCourses = contacts.courses.filter(
    (c) => !q || c.title.toLowerCase().includes(q)
  );
  const filteredPeople = contacts.people.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.subtitle || '').toLowerCase().includes(q) ||
      (p.role || '').toLowerCase().includes(q)
  );

  return (
    <section className="auth-page messages-page">
      <div className="container">
        <div className="chat-v2-topbar">
          <div>
            <span className="section-label">LearnIT Messaging</span>
            <h1>Messages &amp; Announcements</h1>
            <p className="mini-subtext" style={{ fontSize: '0.94rem' }}>
              {isAdmin
                ? 'Post platform announcements, join any course chat, or message instructors and students directly.'
                : isInstructor
                  ? 'Broadcast to everyone, chat with your classes, or message admins and students.'
                  : 'Read announcements, join course discussions, and chat directly with teachers or admin.'}
            </p>
          </div>
          <span className="chat-live-pill">
            <span className="chat-live-dot" /> Auto-sync on
          </span>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div className="chat-layout chat-layout-v2 card">
          {/* Left Sidebar */}
          <aside className="chat-sidebar chat-sidebar-v2">
            <div className="chat-search-wrap">
              <span className="chat-search-icon">{Icons.search}</span>
              <input
                type="text"
                className="chat-search-input"
                placeholder="Search chats..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="chat-group-label">Broadcast</div>
            <button
              type="button"
              className={`chat-contact-v2 ${isSelected('all') ? 'active' : ''}`}
              onClick={() =>
                setActiveChannel({
                  scope: 'all',
                  courseId: null,
                  targetId: null,
                  title: 'All Users (Announcements)',
                  subtitle: 'Platform-wide announcements',
                  kind: 'all',
                  role: null,
                  profileImage: null,
                })
              }
            >
              <span className="chat-avatar-badge badge-all">{Icons.megaphone}</span>
              <span className="chat-contact-text">
                <strong>All Announcements</strong>
                <span className="chat-contact-sub">Admins &amp; instructors post here</span>
              </span>
            </button>

            <div className="chat-group-label">
              {isAdmin
                ? 'All Courses'
                : isInstructor
                  ? 'My Courses'
                  : 'Enrolled Courses'}
            </div>
            {isLoadingContacts ? (
              <p className="mini-subtext" style={{ padding: '6px 12px' }}>
                Loading...
              </p>
            ) : filteredCourses.length === 0 ? (
              <p className="mini-subtext" style={{ padding: '6px 12px' }}>
                No matching courses.
              </p>
            ) : (
              filteredCourses.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`chat-contact-v2 ${
                    isSelected('course', c.id) ? 'active' : ''
                  }`}
                  onClick={() =>
                    setActiveChannel({
                      scope: 'course',
                      courseId: c.id,
                      targetId: null,
                      title: c.title,
                      subtitle: 'Course group discussion',
                      kind: 'course',
                      role: null,
                      profileImage: null,
                    })
                  }
                >
                  <span className="chat-avatar-badge badge-course">{Icons.book}</span>
                  <span className="chat-contact-text">
                    <strong>{c.title}</strong>
                    <span className="chat-contact-sub">Course group</span>
                  </span>
                </button>
              ))
            )}

            <div className="chat-group-label">Direct Messages</div>
            {filteredPeople.length === 0 ? (
              <p className="mini-subtext" style={{ padding: '6px 12px' }}>
                No matching contacts.
              </p>
            ) : (
              filteredPeople.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  className={`chat-contact-v2 ${
                    isSelected('direct', person.id) ? 'active' : ''
                  }`}
                  onClick={() =>
                    setActiveChannel({
                      scope: 'direct',
                      courseId: null,
                      targetId: person.id,
                      title: person.name,
                      subtitle: `${person.role} • ${person.subtitle}`,
                      kind: 'direct',
                      role: person.role,
                      profileImage: person.profileImage || null,
                    })
                  }
                >
                  {person.profileImage ? (
                    <img
                      src={person.profileImage}
                      alt={person.name}
                      className="chat-avatar-img"
                    />
                  ) : (
                    <span className={`chat-avatar-badge badge-role-${person.role}`}>
                      {getInitials(person.name)}
                    </span>
                  )}
                  <span className="chat-contact-text">
                    <span className="chat-contact-title-row">
                      <strong>{person.name}</strong>
                      <span className={`chat-mini-role role-${person.role}`}>
                        {person.role}
                      </span>
                    </span>
                    <span className="chat-contact-sub">{person.subtitle}</span>
                  </span>
                </button>
              ))
            )}
          </aside>

          {/* Right Conversation Panel */}
          <div className="chat-main chat-main-v2">
            <div className="chat-header-v2">
              <div className="chat-header-left">
                {activeChannel.profileImage ? (
                  <img
                    src={activeChannel.profileImage}
                    alt={activeChannel.title}
                    className="chat-avatar-img lg"
                  />
                ) : (
                  <span
                    className={`chat-avatar-badge lg ${
                      activeChannel.kind === 'all'
                        ? 'badge-all'
                        : activeChannel.kind === 'course'
                          ? 'badge-course'
                          : `badge-role-${activeChannel.role || 'student'}`
                    }`}
                  >
                    {activeChannel.kind === 'all'
                      ? Icons.megaphone
                      : activeChannel.kind === 'course'
                        ? Icons.book
                        : getInitials(activeChannel.title)}
                  </span>
                )}
                <div>
                  <h2>{activeChannel.title}</h2>
                  <p className="mini-subtext">{activeChannel.subtitle}</p>
                </div>
              </div>
              <span className="chat-count-pill">
                {messages.length} {messages.length === 1 ? 'msg' : 'msgs'}
              </span>
            </div>

            <div className="chat-messages chat-messages-v2" ref={messagesContainerRef}>
              {messages.length === 0 ? (
                <div className="chat-empty-v2">
                  <CatMascot mood="star" size={96} />
                  <strong>No messages here yet</strong>
                  <p>Say hello and start the conversation!</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`chat-bubble-row ${msg.isMine ? 'mine' : 'theirs'}`}
                  >
                    <div
                      className={`chat-bubble chat-bubble-v2 ${
                        msg.isMine ? 'mine' : 'theirs'
                      }`}
                    >
                      <div className="chat-meta">
                        <strong>{msg.isMine ? 'You' : msg.senderName}</strong>
                        <span
                          className={`chat-role-tag role-tag-${msg.senderRole}`}
                        >
                          {msg.senderRole}
                        </span>
                      </div>
                      <p className="chat-text">{msg.text}</p>
                      <span className="chat-time">
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {canSendHere ? (
              <form className="chat-composer-v2" onSubmit={handleSend}>
                <input
                  type="text"
                  className="chat-composer-input"
                  placeholder={`Write a message to ${activeChannel.title}...`}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm chat-send-btn"
                  disabled={isSending || !draftText.trim()}
                >
                  {Icons.send}
                  <span>{isSending ? 'Sending...' : 'Send'}</span>
                </button>
              </form>
            ) : (
              <div className="chat-readonly-note">
                Only admins and instructors can post announcements here. Pick a course group or contact on the left to chat!
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default Messages;
