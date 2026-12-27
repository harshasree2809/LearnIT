// Safe helpers for reading auth session from localStorage

export const dashboardByRole = {
  admin: '/admin/dashboard',
  instructor: '/instructor/dashboard',
  student: '/student/dashboard',
};

export function getSavedUser() {
  try {
    const token = localStorage.getItem('token');
    const rawUser = localStorage.getItem('user');
    if (!token || !rawUser) return null;
    const parsed = JSON.parse(rawUser);
    if (!parsed || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getDashboardPath(role) {
  return dashboardByRole[role] || '/';
}
