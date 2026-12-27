import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { CatMascot, FloatingDecor } from '../components/Mascot';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function StudentRegister() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    rollNumber: '',
    college: '',
    department: '',
    yearOfStudy: '',
    section: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (event) => {
    setFormData({ ...formData, [event.target.name]: event.target.value });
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
    if (!formData.rollNumber.trim()) {
      newErrors.rollNumber = 'Roll number is required.';
    }
    if (!formData.department.trim()) {
      newErrors.department = 'Department is required.';
    }
    if (!formData.yearOfStudy) {
      newErrors.yearOfStudy = 'Please select your year of study.';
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
      const response = await axios.post(`${API_URL}/api/auth/student/register`, {
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
        rollNumber: formData.rollNumber.trim(),
        college: formData.college.trim(),
        department: formData.department.trim(),
        yearOfStudy: formData.yearOfStudy,
        section: formData.section.trim(),
      });

      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
      navigate('/student/dashboard');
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
            <span className="role-badge">Student Registration</span>
            <h1>Create Student Account</h1>
            <p>Register directly and start exploring published courses</p>
          </div>

          {apiError && (
            <div className="error-banner" role="alert">
              {apiError}
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" noValidate>
            <p className="form-section-title">Account Details</p>
            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="name">Full Name *</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  className={`form-input ${errors.name ? 'input-error' : ''}`}
                  placeholder="e.g. Harsha Sree"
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
                  placeholder="e.g. student@example.com"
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
                  placeholder="e.g. 9123456780"
                  value={formData.phone}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="rollNumber">Roll Number *</label>
                <input
                  id="rollNumber"
                  name="rollNumber"
                  type="text"
                  className={`form-input ${errors.rollNumber ? 'input-error' : ''}`}
                  placeholder="e.g. 22ABC123"
                  value={formData.rollNumber}
                  onChange={handleChange}
                />
                {errors.rollNumber && (
                  <p className="error-text">{errors.rollNumber}</p>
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

            <p className="form-section-title">Academic Details</p>
            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="college">College</label>
                <input
                  id="college"
                  name="college"
                  type="text"
                  className="form-input"
                  placeholder="Malla Reddy University"
                  value={formData.college}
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
                  placeholder="CSE"
                  value={formData.department}
                  onChange={handleChange}
                />
                {errors.department && (
                  <p className="error-text">{errors.department}</p>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="yearOfStudy">Year *</label>
                <select
                  id="yearOfStudy"
                  name="yearOfStudy"
                  className={`form-input ${errors.yearOfStudy ? 'input-error' : ''}`}
                  value={formData.yearOfStudy}
                  onChange={handleChange}
                >
                  <option value="">Select year</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </select>
                {errors.yearOfStudy && (
                  <p className="error-text">{errors.yearOfStudy}</p>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="section">Section</label>
                <input
                  id="section"
                  name="section"
                  type="text"
                  className="form-input"
                  placeholder="A"
                  value={formData.section}
                  onChange={handleChange}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={isLoading}
            >
              {isLoading ? 'Creating account...' : 'Register Student'}
            </button>
          </form>

          <p className="auth-switch-note">
            Already registered? <Link to="/login/student">Student Login</Link>
          </p>
          <Link to="/register" className="back-link">
            &larr; Back to role selection
          </Link>
        </div>
      </div>
    </section>
  );
}

export default StudentRegister;
