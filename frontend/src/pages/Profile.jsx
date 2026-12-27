import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import AvatarPicker, { PRESET_AVATARS } from '../components/AvatarPicker';
import { CatMascot, FoxMascot } from '../components/Mascot';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const dashboardByRole = {
  admin: '/admin/dashboard',
  instructor: '/instructor/dashboard',
  student: '/student/dashboard',
};

function Profile() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    department: '',
    qualification: '',
    experience: '',
    specialization: '',
    rollNumber: '',
    college: '',
    yearOfStudy: '',
    section: '',
  });
  const [selectedAvatar, setSelectedAvatar] = useState(PRESET_AVATARS[0].url);
  const [profileFile, setProfileFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  // Optional password change
  const [showPasswordBox, setShowPasswordBox] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Student-only portfolio: enrolled courses & earned certificates
  const [myCourses, setMyCourses] = useState([]);
  const [myCertificates, setMyCertificates] = useState([]);

  const token = localStorage.getItem('token');
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  useEffect(() => {
    const loadProfile = async () => {
      setIsLoading(true);
      try {
        const res = await axios.get(`${API_URL}/api/auth/me`, authHeaders);
        const u = res.data.user;
        setUser(u);
        localStorage.setItem('user', JSON.stringify(u));

        setFormData({
          name: u.name || '',
          phone: u.phone || '',
          department: u.department || '',
          qualification: u.qualification || '',
          experience: u.experience ?? '',
          specialization: u.specialization || '',
          rollNumber: u.rollNumber || '',
          college: u.college || '',
          yearOfStudy: u.yearOfStudy || '',
          section: u.section || '',
        });
        setSelectedAvatar(u.profileImage || PRESET_AVATARS[0].url);

        if (u.role === 'student') {
          const [enrRes, resRes] = await Promise.all([
            axios.get(`${API_URL}/api/courses/enrolled/my`, authHeaders),
            axios.get(`${API_URL}/api/results/my`, authHeaders),
          ]);
          setMyCourses(enrRes.data.courses || []);
          const certs = (resRes.data.results || []).filter(
            (r) => r.assessment?.type === 'final' && r.passed
          );
          setMyCertificates(certs);
        }
      } catch (err) {
        if (err.response?.status === 401 || err.response?.status === 403) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          navigate('/login');
          return;
        }
        setError('Unable to load profile details.');
      } finally {
        setIsLoading(false);
      }
    };
    loadProfile();
  }, [navigate, token]);

  const handleChange = (event) => {
    setFormData({ ...formData, [event.target.name]: event.target.value });
  };

  const handleFileChange = (file) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setProfileFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setProfileFile(null);
    setPreviewUrl('');
  };

  const handleSelectAvatar = (url) => {
    handleClearFile();
    setSelectedAvatar(url);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!formData.name.trim()) {
      setError('Full name is required.');
      return;
    }

    if (showPasswordBox && passwordForm.newPassword) {
      if (passwordForm.newPassword.length < 6) {
        setError('New password must be at least 6 characters.');
        return;
      }
      if (passwordForm.newPassword !== passwordForm.confirmPassword) {
        setError('New passwords do not match.');
        return;
      }
    }

    setIsSaving(true);
    try {
      let response;

      if (user.role === 'instructor') {
        const payload = new FormData();
        payload.append('name', formData.name.trim());
        payload.append('phone', formData.phone.trim());
        payload.append('department', formData.department.trim());
        payload.append('qualification', formData.qualification.trim());
        payload.append('experience', formData.experience || '0');
        payload.append('specialization', formData.specialization.trim());

        if (profileFile) {
          payload.append('profileImage', profileFile);
        } else {
          payload.append('avatar', selectedAvatar);
        }

        if (showPasswordBox && passwordForm.newPassword) {
          payload.append('currentPassword', passwordForm.currentPassword);
          payload.append('newPassword', passwordForm.newPassword);
        }

        response = await axios.put(
          `${API_URL}/api/auth/profile`,
          payload,
          authHeaders
        );
      } else {
        const payload = {
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          rollNumber: formData.rollNumber.trim(),
          college: formData.college.trim(),
          department: formData.department.trim(),
          yearOfStudy: formData.yearOfStudy,
          section: formData.section.trim(),
        };

        if (showPasswordBox && passwordForm.newPassword) {
          payload.currentPassword = passwordForm.currentPassword;
          payload.newPassword = passwordForm.newPassword;
        }

        response = await axios.put(
          `${API_URL}/api/auth/profile`,
          payload,
          authHeaders
        );
      }

      const updatedUser = response.data.user;
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setSelectedAvatar(updatedUser.profileImage || PRESET_AVATARS[0].url);
      handleClearFile();
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowPasswordBox(false);
      setMessage(response.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <section className="auth-page">
        <div className="container">
          <p className="empty-state">Loading your profile...</p>
        </div>
      </section>
    );
  }

  if (!user) return null;

  const initials = (user.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <section className="auth-page">
      <div className="container">
        <div className="login-card login-card-wide">
          <Link
            to={dashboardByRole[user.role] || '/'}
            className="inline-back-link"
          >
            &larr; Back to Dashboard
          </Link>

          {/* Profile Summary Header */}
          <div className="instructor-card-top" style={{ marginBottom: '20px' }}>
            <div className="instructor-mini-profile">
              {user.role === 'instructor' ? (
                <img
                  src={previewUrl || selectedAvatar}
                  alt={user.name}
                  className="instructor-photo"
                />
              ) : (
                <div className="profile-initials-circle">{initials}</div>
              )}
              <div>
                <h1 style={{ fontSize: '1.6rem' }}>{user.name}</h1>
                <p className="mini-subtext">{user.email}</p>
                <div className="topic-header" style={{ marginTop: '6px' }}>
                  <span className="level-badge" style={{ textTransform: 'capitalize' }}>
                    {user.role}
                  </span>
                  <span className={`status-badge status-${user.status}`}>
                    {(user.status || 'active').toUpperCase()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {message && <div className="success-message">{message}</div>}
          {error && <div className="error-banner">{error}</div>}

          <form onSubmit={handleSubmit}>
            {/* Instructor Avatar / Cloudinary Photo Upload */}
            {user.role === 'instructor' && (
              <AvatarPicker
                selectedAvatar={selectedAvatar}
                previewUrl={previewUrl}
                uploadedFileName={profileFile?.name || ''}
                onSelectAvatar={handleSelectAvatar}
                onFileChange={handleFileChange}
                onClearFile={handleClearFile}
              />
            )}

            <p className="form-section-title">Account Information</p>
            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="prof-name">Full Name *</label>
                <input
                  id="prof-name"
                  name="name"
                  type="text"
                  className="form-input"
                  value={formData.name}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="prof-email">Email (read-only)</label>
                <input
                  id="prof-email"
                  type="email"
                  className="form-input"
                  value={user.email}
                  disabled
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                />
              </div>

              {user.role !== 'admin' && (
                <div className="form-group">
                  <label htmlFor="prof-phone">Phone Number</label>
                  <input
                    id="prof-phone"
                    name="phone"
                    type="tel"
                    className="form-input"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                </div>
              )}

              <div className="form-group">
                <label>Member Since</label>
                <input
                  type="text"
                  className="form-input"
                  value={
                    user.createdAt
                      ? new Date(user.createdAt).toLocaleDateString()
                      : '-'
                  }
                  disabled
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                />
              </div>
            </div>

            {/* Instructor Professional Fields */}
            {user.role === 'instructor' && (
              <>
                <p className="form-section-title">Professional Details</p>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label htmlFor="prof-dept">Department</label>
                    <input
                      id="prof-dept"
                      name="department"
                      type="text"
                      className="form-input"
                      value={formData.department}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="prof-qual">Qualification</label>
                    <input
                      id="prof-qual"
                      name="qualification"
                      type="text"
                      className="form-input"
                      value={formData.qualification}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="prof-exp">Years of Experience</label>
                    <input
                      id="prof-exp"
                      name="experience"
                      type="number"
                      min="0"
                      className="form-input"
                      value={formData.experience}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="prof-spec">Specialization</label>
                    <input
                      id="prof-spec"
                      name="specialization"
                      type="text"
                      className="form-input"
                      value={formData.specialization}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </>
            )}

            {/* Student Academic Fields */}
            {user.role === 'student' && (
              <>
                <p className="form-section-title">Academic Details</p>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label htmlFor="prof-roll">Roll Number</label>
                    <input
                      id="prof-roll"
                      name="rollNumber"
                      type="text"
                      className="form-input"
                      value={formData.rollNumber}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="prof-college">College</label>
                    <input
                      id="prof-college"
                      name="college"
                      type="text"
                      className="form-input"
                      value={formData.college}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="prof-sdept">Department</label>
                    <input
                      id="prof-sdept"
                      name="department"
                      type="text"
                      className="form-input"
                      value={formData.department}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="prof-year">Year of Study</label>
                    <select
                      id="prof-year"
                      name="yearOfStudy"
                      className="form-input"
                      value={formData.yearOfStudy}
                      onChange={handleChange}
                    >
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="prof-section">Section</label>
                    <input
                      id="prof-section"
                      name="section"
                      type="text"
                      className="form-input"
                      value={formData.section}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </>
            )}

            {/* Optional Change Password Toggle */}
            <div style={{ marginTop: '12px', marginBottom: '20px' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setShowPasswordBox(!showPasswordBox)}
              >
                {showPasswordBox ? 'Cancel Password Change' : 'Change Password'}
              </button>
            </div>

            {showPasswordBox && (
              <div className="inline-material-form" style={{ marginBottom: '20px' }}>
                <div className="form-group">
                  <label htmlFor="curr-pw">Current Password</label>
                  <input
                    id="curr-pw"
                    type="password"
                    className="form-input"
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm({
                        ...passwordForm,
                        currentPassword: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label htmlFor="new-pw">New Password</label>
                    <input
                      id="new-pw"
                      type="password"
                      className="form-input"
                      placeholder="At least 6 characters"
                      value={passwordForm.newPassword}
                      onChange={(e) =>
                        setPasswordForm({
                          ...passwordForm,
                          newPassword: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="conf-pw">Confirm New Password</label>
                    <input
                      id="conf-pw"
                      type="password"
                      className="form-input"
                      value={passwordForm.confirmPassword}
                      onChange={(e) =>
                        setPasswordForm({
                          ...passwordForm,
                          confirmPassword: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={isSaving}
            >
              {isSaving ? 'Saving Changes...' : 'Save Profile Changes'}
            </button>
          </form>
        </div>

        {/* Student-only: My Courses & Earned Certificates */}
        {user?.role === 'student' && (
          <div className="profile-extras">
            {/* My Courses Section */}
            <div className="card profile-extra-card">
              <div className="profile-extra-header">
                <div>
                  <span className="section-label">Learning Journey</span>
                  <h2>My Courses ({myCourses.length})</h2>
                </div>
                <Link to="/student/dashboard" className="btn btn-outline btn-sm">
                  Browse More
                </Link>
              </div>

              {myCourses.length === 0 ? (
                <div className="profile-empty-mini">
                  <CatMascot mood="star" size={88} />
                  <p>You have not enrolled in any courses yet.</p>
                  <Link to="/student/dashboard" className="btn btn-primary btn-sm">
                    Explore Courses
                  </Link>
                </div>
              ) : (
                <div className="profile-mini-grid">
                  {myCourses.map((c) => {
                    const pct = c.progressPercentage ?? 0;
                    const done = Boolean(c.isCompleted);
                    return (
                      <article key={c.id} className="profile-course-tile">
                        <div className="profile-tile-top">
                          <span className="level-badge">{c.level || 'Beginner'}</span>
                          <span
                            className={`status-badge ${
                              done ? 'status-active' : 'status-pending'
                            }`}
                            style={{ marginBottom: 0 }}
                          >
                            {done ? 'COMPLETED' : `${pct}% DONE`}
                          </span>
                        </div>
                        <h3>{c.title}</h3>
                        <p className="mini-subtext">
                          {c.instructor?.name || 'LearnIT Faculty'} &bull; {c.category}
                        </p>
                        <div className="progress-track" style={{ margin: '10px 0 12px' }}>
                          <div
                            className="progress-fill"
                            style={{ width: `${done ? 100 : pct}%` }}
                          />
                        </div>
                        <Link
                          to={`/courses/${c.id}`}
                          className="btn btn-outline btn-sm btn-full"
                        >
                          {done ? 'Review Course →' : 'Continue Learning →'}
                        </Link>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* My Certificates Section */}
            <div className="card profile-extra-card">
              <div className="profile-extra-header">
                <div>
                  <span className="section-label">Achievements</span>
                  <h2>My Certificates ({myCertificates.length})</h2>
                </div>
              </div>

              {myCertificates.length === 0 ? (
                <div className="profile-empty-mini">
                  <CatMascot mood="star" size={88} />
                  <p>
                    Complete all topics, pass every topic quiz, and pass a Final
                    Assessment to unlock your printable certificate!
                  </p>
                </div>
              ) : (
                <div className="profile-mini-grid">
                  {myCertificates.map((cert) => {
                    const shortId = String(cert.id || '')
                      .slice(-8)
                      .toUpperCase();
                    const certCode = `LIT-${shortId.slice(0, 4)}-${shortId.slice(4)}`;
                    return (
                      <article key={cert.id} className="profile-cert-tile">
                        <div className="profile-cert-top">
                          <span className="profile-cert-badge">
                            &#127942; VERIFIED
                          </span>
                          <span className="profile-cert-id">{certCode}</span>
                        </div>
                        <div className="profile-cert-body">
                          <FoxMascot mood="trophy" size={72} />
                          <div>
                            <h3>{cert.course?.title || 'Course'}</h3>
                            <p className="mini-subtext">
                              Final Score: <strong>{cert.percentage}%</strong> (
                              {cert.score}/{cert.totalQuestions})
                            </p>
                            <p className="mini-subtext">
                              Awarded{' '}
                              {new Date(cert.submittedAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </p>
                          </div>
                        </div>
                        <Link
                          to={`/assessments/${cert.assessment?._id || cert.assessment}/take`}
                          className="btn btn-primary btn-sm btn-full"
                        >
                          View / Print Certificate →
                        </Link>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default Profile;
