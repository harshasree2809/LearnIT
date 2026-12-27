import { Link, Navigate } from 'react-router-dom';
import { FoxMascot, FloatingDecor } from '../components/Mascot';
import { getSavedUser, getDashboardPath } from '../utils/auth';

const loginRoles = [
  {
    title: 'Admin Login',
    description: 'Manage students, instructors, and courses across the platform.',
    path: '/login/admin',
    buttonText: 'Continue as Admin',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
  },
  {
    title: 'Instructor Login',
    description: 'Create learning materials, generate AI questions, and track scores.',
    path: '/login/instructor',
    buttonText: 'Continue as Instructor',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
    ),
  },
  {
    title: 'Student Login',
    description: 'Access materials, attempt assessments, and track your progress.',
    path: '/login/student',
    buttonText: 'Continue as Student',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10 12 5 2 10l10 5 10-5Z" />
        <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5" />
      </svg>
    ),
  },
];

function LoginSelection() {
  const currentUser = getSavedUser();
  if (currentUser) {
    return <Navigate to={getDashboardPath(currentUser.role)} replace />;
  }

  return (
    <section className="auth-page">
      <FloatingDecor variant="auth" />
      <div className="container" style={{ position: 'relative', zIndex: 2 }}>
        <div className="auth-header">
          <div className="register-mascot-row">
            <FoxMascot mood="glasses" size={128} />
          </div>
          <span className="section-label">Welcome Back to LearnIT</span>
          <h1>Choose Your Role to Login</h1>
          <p>
            Select the portal that matches your account on LearnIT.
          </p>
        </div>

        <div className="grid-3">
          {loginRoles.map((role) => (
            <article key={role.title} className="card role-card">
              <div className="card-body">
                <div className="card-icon" aria-hidden="true">
                  {role.icon}
                </div>
                <h3>{role.title}</h3>
                <p>{role.description}</p>
              </div>
              <Link to={role.path} className="btn btn-primary btn-full">
                {role.buttonText}
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default LoginSelection;
