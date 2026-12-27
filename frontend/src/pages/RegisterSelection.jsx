import { Link, Navigate } from 'react-router-dom';
import { CatMascot, FloatingDecor } from '../components/Mascot';
import { getSavedUser, getDashboardPath } from '../utils/auth';

const registerRoles = [
  {
    title: 'Instructor Registration',
    description:
      'Register with your qualifications and photo/avatar. Your account waits for admin approval before login.',
    path: '/register/instructor',
    buttonText: 'Register as Instructor',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
    ),
  },
  {
    title: 'Student Registration',
    description:
      'Register with your academic details and log in immediately to browse and enroll in courses.',
    path: '/register/student',
    buttonText: 'Register as Student',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10 12 5 2 10l10 5 10-5Z" />
        <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5" />
      </svg>
    ),
  },
];

function RegisterSelection() {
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
            <CatMascot mood="star" size={132} />
          </div>
          <span className="section-label">Create Account</span>
          <h1>Choose Your Role to Register</h1>
          <p>
            Join LearnIT as an Instructor or Student. Admin accounts are added directly in the database.
          </p>
        </div>

        <div className="grid-2 register-grid">
          {registerRoles.map((role) => (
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

        <p className="auth-switch-note">
          Already have an account? <Link to="/login">Login here</Link>
        </p>
      </div>
    </section>
  );
}

export default RegisterSelection;
