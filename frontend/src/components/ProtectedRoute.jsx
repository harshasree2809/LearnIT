import { Navigate } from 'react-router-dom';
import { getSavedUser, getDashboardPath } from '../utils/auth';

// Simple frontend route guard.
// Remember: real security/authorization is ALWAYS enforced on the Express backend.
function ProtectedRoute({ allowedRoles, children }) {
  const savedUser = getSavedUser();

  if (!savedUser) {
    const loginRole = allowedRoles?.[0] || '';
    return <Navigate to={loginRole ? `/login/${loginRole}` : '/login'} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(savedUser.role)) {
    return <Navigate to={getDashboardPath(savedUser.role)} replace />;
  }

  return children;
}

export default ProtectedRoute;
