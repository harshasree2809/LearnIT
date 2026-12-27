import { Link, useLocation } from 'react-router-dom';

const dashboardByRole = {
  admin: '/admin/dashboard',
  instructor: '/instructor/dashboard',
  student: '/student/dashboard',
};

function Footer() {
  useLocation(); // Keep footer link in sync after login/logout
  const currentYear = new Date().getFullYear();

  let currentUser = null;
  try {
    const token = localStorage.getItem('token');
    const rawUser = localStorage.getItem('user');
    if (token && rawUser) currentUser = JSON.parse(rawUser);
  } catch {
    currentUser = null;
  }

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-inner">
          <div className="footer-brand">
            <Link to="/" className="logo">
              <span className="logo-badge" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 10 12 5 2 10l10 5 10-5Z" />
                  <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5" />
                </svg>
              </span>
              <span>LearnIT</span>
            </Link>
            <p>
              A Student Learning and Performance Analytics Platform built to help
              admins, instructors, and students learn smarter with data and AI.
            </p>
          </div>

          <div className="footer-links">
            <Link to="/">Home</Link>
            <Link to="/#features">Features</Link>
            <Link to="/#about">About</Link>
            {currentUser ? (
              <Link to={dashboardByRole[currentUser.role] || '/'}>Dashboard</Link>
            ) : (
              <Link to="/login">Login</Link>
            )}
          </div>
        </div>

        <div className="footer-bottom">
          <p>&copy; {currentYear} LearnIT. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
