import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FoxMascot, FloatingDecor } from './Mascot';
import { getSavedUser, getDashboardPath } from '../utils/auth';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function LoginForm({ role, title, subtitle }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  // Prevents Chrome/Edge from force-filling saved credentials as real text on page load
  const [inputsUnlocked, setInputsUnlocked] = useState(false);

  const normalizedRole = role.toLowerCase();
  const existingUser = getSavedUser();

  // Clear fields whenever switching between Admin / Instructor / Student login
  useEffect(() => {
    setEmail('');
    setPassword('');
    setErrors({});
    setApiError('');
    setShowPassword(false);
    setPasswordFocused(false);
    setInputsUnlocked(false);
  }, [normalizedRole]);

  // If already logged in as this role (or any role), go straight to dashboard
  if (existingUser) {
    return <Navigate to={getDashboardPath(existingUser.role)} replace />;
  }

  const validateForm = () => {
    const newErrors = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email.trim()) {
      newErrors.email = 'Please enter your email address.';
    } else if (!emailPattern.test(email.trim())) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (!password.trim()) {
      newErrors.password = 'Please enter your password.';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters.';
    }

    return newErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError('');
    setNotice('');

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsLoading(true);

    try {
      const response = await axios.post(`${API_URL}/api/auth/login`, {
        email: email.trim(),
        password,
        role: normalizedRole,
      });

      const { token, user } = response.data;

      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));

      navigate(getDashboardPath(normalizedRole));
    } catch (error) {
      setApiError(
        error.response?.data?.message ||
          'Unable to connect to the server. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Cute fox covers its eyes when typing a hidden password!
  const foxMood = passwordFocused && !showPassword ? 'coverEyes' : 'peek';

  return (
    <section className="auth-page login-page">
      <FloatingDecor variant="auth" />
      <div className="container">
        <div className="login-mascot-wrapper">
          <FoxMascot mood={foxMood} size={112} className="login-peek-mascot" />
          <div className="login-card login-card-elevated login-card-compact">
          <div className="login-card-header">
            <span className="role-badge">{role} Portal</span>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>

          {notice && (
            <div className="info-banner" role="status">
              {notice}
            </div>
          )}

          {apiError && (
            <div className="error-banner" role="alert">
              {apiError}
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" noValidate>
            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name={`learnit_${normalizedRole}_email`}
                type="email"
                className={`form-input ${errors.email ? 'input-error' : ''}`}
                placeholder={`Enter your ${normalizedRole} email`}
                value={email}
                readOnly={!inputsUnlocked}
                onFocus={() => setInputsUnlocked(true)}
                onMouseDown={() => setInputsUnlocked(true)}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="off"
              />
              {errors.email && <p className="error-text">{errors.email}</p>}
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="password-wrapper">
                <input
                  id="password"
                  name={`learnit_${normalizedRole}_password`}
                  type={showPassword ? 'text' : 'password'}
                  className={`form-input ${errors.password ? 'input-error' : ''}`}
                  placeholder="Enter your password"
                  value={password}
                  readOnly={!inputsUnlocked}
                  onMouseDown={() => setInputsUnlocked(true)}
                  onChange={(event) => setPassword(event.target.value)}
                  onFocus={() => {
                    setInputsUnlocked(true);
                    setPasswordFocused(true);
                  }}
                  onBlur={() => setPasswordFocused(false)}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.password && <p className="error-text">{errors.password}</p>}
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={isLoading}
            >
              {isLoading ? 'Logging in...' : 'Login'}
            </button>
          </form>

          {normalizedRole !== 'admin' ? (
            <p className="auth-switch-note">
              New {normalizedRole}?{' '}
              <Link to={`/register/${normalizedRole}`}>Create an account</Link>
            </p>
          ) : (
            <p className="auth-switch-note muted-note">
              Admin accounts are managed directly in the database.
            </p>
          )}

          <Link to="/login" className="back-link">
            &larr; Back to role selection
          </Link>
        </div>
        </div>
      </div>
    </section>
  );
}

export default LoginForm;
