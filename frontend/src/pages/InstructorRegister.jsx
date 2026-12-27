import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import AvatarPicker, { PRESET_AVATARS } from '../components/AvatarPicker';
import { CatMascot, FloatingDecor } from '../components/Mascot';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function InstructorRegister() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    qualification: '',
    specialization: '',
    experience: '',
    department: '',
  });
  const [selectedAvatar, setSelectedAvatar] = useState(PRESET_AVATARS[0].url);
  const [profileFile, setProfileFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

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

  const validateForm = () => {
    const newErrors = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formData.name.trim()) newErrors.name = 'Full name is required.';
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required.';
    } else if (!emailPattern.test(formData.email.trim())) {
      newErrors.email = 'Please enter a valid email address.';
    }
    if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters.';
    }
    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.';
    }
    if (!formData.qualification.trim()) {
      newErrors.qualification = 'Qualification is required.';
    }
    if (!formData.specialization.trim()) {
      newErrors.specialization = 'Specialization is required.';
    }
    if (!formData.department.trim()) {
      newErrors.department = 'Department is required.';
    }

    return newErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError('');

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsLoading(true);

    try {
      const payload = new FormData();
      payload.append('name', formData.name.trim());
      payload.append('email', formData.email.trim());
      payload.append('phone', formData.phone.trim());
      payload.append('password', formData.password);
      payload.append('qualification', formData.qualification.trim());
      payload.append('specialization', formData.specialization.trim());
      payload.append('experience', formData.experience || '0');
      payload.append('department', formData.department.trim());

      if (profileFile) {
        payload.append('profileImage', profileFile);
      } else {
        payload.append('avatar', selectedAvatar);
      }

      const response = await axios.post(
        `${API_URL}/api/auth/instructor/register`,
        payload
      );

      // Save session and open the dashboard, which displays the
      // "Waiting for Admin Approval" screen until Admin approves the account.
      handleClearFile();
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
      navigate('/instructor/dashboard');
    } catch (error) {
      setApiError(
        error.response?.data?.message || 'Unable to register right now.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="auth-page">
      <FloatingDecor variant="auth" />
      <div className="container" style={{ position: 'relative', zIndex: 2 }}>
        <div className="login-card login-card-wide login-card-elevated">
          <div className="login-card-header">
            <div className="register-mascot-row">
              <CatMascot mood="star" size={124} />
            </div>
            <span className="role-badge">Instructor Registration</span>
            <h1>Apply as an Instructor</h1>
            <p>
              After registration, your account will be pending until Admin approves it.
            </p>
          </div>

          {apiError && (
            <div className="error-banner" role="alert">
              {apiError}
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" noValidate>
            <AvatarPicker
              selectedAvatar={selectedAvatar}
              previewUrl={previewUrl}
              uploadedFileName={profileFile?.name || ''}
              onSelectAvatar={handleSelectAvatar}
              onFileChange={handleFileChange}
              onClearFile={handleClearFile}
            />

            <p className="form-section-title">Personal &amp; Account Details</p>
            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="name">Full Name *</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  className={`form-input ${errors.name ? 'input-error' : ''}`}
                  placeholder="e.g. Rahul Kumar"
                  value={formData.name}
                  onChange={handleChange}
                />
                {errors.name && <p className="error-text">{errors.name}</p>}
              </div>

              <div className="form-group">
                <label htmlFor="email">Email *</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  className={`form-input ${errors.email ? 'input-error' : ''}`}
                  placeholder="e.g. rahul@example.com"
                  autoComplete="off"
                  value={formData.email}
                  onChange={handleChange}
                />
                {errors.email && <p className="error-text">{errors.email}</p>}
              </div>

              <div className="form-group">
                <label htmlFor="phone">Phone Number</label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  className="form-input"
                  placeholder="e.g. 9876543210"
                  value={formData.phone}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="department">Department *</label>
                <input
                  id="department"
                  name="department"
                  type="text"
                  className={`form-input ${errors.department ? 'input-error' : ''}`}
                  placeholder="e.g. CSE"
                  value={formData.department}
                  onChange={handleChange}
                />
                {errors.department && (
                  <p className="error-text">{errors.department}</p>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="password">Password *</label>
                <div className="password-wrapper">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className={`form-input ${errors.password ? 'input-error' : ''}`}
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={handleChange}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {errors.password && <p className="error-text">{errors.password}</p>}
              </div>

              <div className="form-group">
                <label htmlFor="confirmPassword">Confirm Password *</label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  className={`form-input ${errors.confirmPassword ? 'input-error' : ''}`}
                  placeholder="Re-enter your password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                />
                {errors.confirmPassword && (
                  <p className="error-text">{errors.confirmPassword}</p>
                )}
              </div>
            </div>

            <p className="form-section-title">Professional Details</p>
            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="qualification">Qualification *</label>
                <input
                  id="qualification"
                  name="qualification"
                  type="text"
                  className={`form-input ${errors.qualification ? 'input-error' : ''}`}
                  placeholder="M.Tech / Ph.D."
                  value={formData.qualification}
                  onChange={handleChange}
                />
                {errors.qualification && (
                  <p className="error-text">{errors.qualification}</p>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="experience">Years of Experience</label>
                <input
                  id="experience"
                  name="experience"
                  type="number"
                  min="0"
                  className="form-input"
                  placeholder="e.g. 4"
                  value={formData.experience}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="specialization">Specialization *</label>
              <input
                id="specialization"
                name="specialization"
                type="text"
                className={`form-input ${errors.specialization ? 'input-error' : ''}`}
                placeholder="e.g. Full Stack Web Development, AI & ML"
                value={formData.specialization}
                onChange={handleChange}
              />
              {errors.specialization && (
                <p className="error-text">{errors.specialization}</p>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={isLoading}
            >
              {isLoading ? 'Submitting...' : 'Register Instructor'}
            </button>
          </form>

          <p className="auth-switch-note">
            Already have an account? <Link to="/login/instructor">Instructor Login</Link>
          </p>
          <Link to="/register" className="back-link">
            &larr; Back to role selection
          </Link>
        </div>
      </div>
    </section>
  );
}

export default InstructorRegister;
