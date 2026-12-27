import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getSavedUser, getDashboardPath } from '../utils/auth';

// Simple clean SVG icons (no extra library needed)
const NavIcons = {
  home: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 10v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10" />
    </svg>
  ),
  dashboard: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  instructors: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  live: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="6" width="15" height="12" rx="2.5" />
      <path d="m17 10 5-3v10l-5-3Z" />
    </svg>
  ),
  messages: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
    </svg>
  ),
  user: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </svg>
  ),
  logout: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
  chevron: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  ),
};

function getInitials(name = '') {
  const clean = name.replace(/^(prof\.|dr\.|mr\.|mrs\.|ms\.)\s+/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getDisplayFirstName(name = '') {
  const clean = name.replace(/^(prof\.|dr\.|mr\.|mrs\.|ms\.)\s+/i, '').trim();
  return clean.split(/\s+/)[0] || name.split(' ')[0] || 'User';
}

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const dropdownRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  const currentUser = getSavedUser();
  const dashboardPath = currentUser ? getDashboardPath(currentUser.role) : '/';

  const closeAll = () => {
    setMenuOpen(false);
    setAccountOpen(false);
  };

  // Close menus on route change
  useEffect(() => {
    closeAll();
  }, [location.pathname, location.hash]);

  // Close account dropdown on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setAccountOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setAccountOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    closeAll();
    navigate('/login');
  };

  // Keep top navigation minimal and role-specific
  const centerLinks = !currentUser
    ? [
        { to: '/', label: 'Home', active: location.pathname === '/' && !location.hash },
        { to: '/#features', label: 'Features', active: location.hash === '#features' },
        { to: '/#about', label: 'About', active: location.hash === '#about' },
      ]
    : [
        {
          to: dashboardPath,
          label: 'Dashboard',
          icon: NavIcons.dashboard,
          active:
            location.pathname.includes('/dashboard') ||
            location.pathname.startsWith('/courses/'),
        },
        ...(currentUser.role === 'student'
          ? [
              {
                to: '/instructors',
                label: 'Instructors',
                icon: NavIcons.instructors,
                active: location.pathname === '/instructors',
              },
            ]
          : []),
        {
          to: '/live-sessions',
          label: 'Live',
          icon: NavIcons.live,
          active: location.pathname === '/live-sessions',
        },
        {
          to: '/messages',
          label: 'Messages',
          icon: NavIcons.messages,
          active: location.pathname === '/messages',
        },
      ];

  const firstName = getDisplayFirstName(currentUser?.name);
  const roleLabel = currentUser?.role
    ? currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1)
    : '';

  return (
    <header className="navbar navbar-v2">
      <div className="container navbar-v2-inner">
        {/* Left: Brand Logo */}
        <Link to={currentUser ? dashboardPath : '/'} className="logo" onClick={closeAll}>
          <span className="logo-badge" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 10 12 5 2 10l10 5 10-5Z" />
              <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5" />
            </svg>
          </span>
          <span>
            Learn<span className="accent">IT</span>
          </span>
        </Link>

        {/* Center: Sleek Segmented Pill Dock (Desktop) */}
        <nav className="nav-pill-dock" aria-label="Main navigation">
          {centerLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`nav-pill-item ${item.active ? 'active' : ''}`}
              onClick={closeAll}
            >
              {item.icon && <span className="nav-pill-icon">{item.icon}</span>}
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        {/* Right: Auth CTAs or Clean Account Dropdown (Desktop) */}
        <div className="nav-right-actions">
          {!currentUser ? (
            <>
              <Link
                to="/register"
                className={`nav-ghost-link ${location.pathname.startsWith('/register') ? 'active' : ''}`}
                onClick={closeAll}
              >
                Register
              </Link>
              <Link to="/login" className="btn btn-primary btn-sm nav-cta-btn" onClick={closeAll}>
                Login
              </Link>
            </>
          ) : (
            <div className="nav-account-wrap" ref={dropdownRef}>
              <button
                type="button"
                className={`nav-account-trigger ${accountOpen ? 'open' : ''}`}
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
              >
                {currentUser.profileImage ? (
                  <img
                    src={currentUser.profileImage}
                    alt={currentUser.name}
                    className="nav-avatar-img"
                  />
                ) : (
                  <span className="nav-avatar-initials">{getInitials(currentUser.name)}</span>
                )}
                <span className="nav-account-meta">
                  <span className="nav-account-name">{firstName}</span>
                  <span className={`nav-role-chip role-${currentUser.role}`}>{roleLabel}</span>
                </span>
                <span className="nav-account-chevron">{NavIcons.chevron}</span>
              </button>

              {accountOpen && (
                <div className="nav-account-dropdown" role="menu">
                  <div className="nav-dropdown-header">
                    <div className="nav-dropdown-name">{currentUser.name}</div>
                    <div className="nav-dropdown-email">{currentUser.email}</div>
                  </div>
                  <div className="nav-dropdown-divider" />
                  <Link
                    to="/profile"
                    className={`nav-dropdown-item ${location.pathname === '/profile' ? 'active' : ''}`}
                    role="menuitem"
                    onClick={closeAll}
                  >
                    {NavIcons.user}
                    <span>My Profile</span>
                  </Link>
                  <Link
                    to="/"
                    className="nav-dropdown-item"
                    role="menuitem"
                    onClick={closeAll}
                  >
                    {NavIcons.home}
                    <span>Landing Page</span>
                  </Link>
                  <div className="nav-dropdown-divider" />
                  <button
                    type="button"
                    className="nav-dropdown-item danger"
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    {NavIcons.logout}
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          className="menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {menuOpen ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Collapsible Drawer */}
      {menuOpen && (
        <div className="nav-mobile-drawer" role="dialog" aria-label="Mobile menu">
          {currentUser && (
            <div className="nav-mobile-user">
              {currentUser.profileImage ? (
                <img
                  src={currentUser.profileImage}
                  alt={currentUser.name}
                  className="nav-avatar-img"
                />
              ) : (
                <span className="nav-avatar-initials">{getInitials(currentUser.name)}</span>
              )}
              <div className="nav-mobile-user-text">
                <div className="nav-dropdown-name">{currentUser.name}</div>
                <div className="nav-dropdown-email">{currentUser.email}</div>
              </div>
              <span className={`nav-role-chip role-${currentUser.role}`}>{roleLabel}</span>
            </div>
          )}
          {centerLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`nav-mobile-link ${item.active ? 'active' : ''}`}
              onClick={closeAll}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          ))}
          <div className="nav-dropdown-divider" />
          {!currentUser ? (
            <div className="nav-mobile-auth">
              <Link to="/register" className="btn btn-secondary btn-full" onClick={closeAll}>
                Register
              </Link>
              <Link to="/login" className="btn btn-primary btn-full" onClick={closeAll}>
                Login
              </Link>
            </div>
          ) : (
            <>
              <Link to="/profile" className="nav-mobile-link" onClick={closeAll}>
                {NavIcons.user}
                <span>My Profile ({roleLabel})</span>
              </Link>
              <Link to="/" className="nav-mobile-link" onClick={closeAll}>
                {NavIcons.home}
                <span>Landing Page</span>
              </Link>
              <button type="button" className="nav-mobile-link danger" onClick={handleLogout}>
                {NavIcons.logout}
                <span>Logout</span>
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
}

export default Navbar;
