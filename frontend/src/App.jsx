import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import LoginSelection from './pages/LoginSelection';
import AdminLogin from './pages/AdminLogin';
import InstructorLogin from './pages/InstructorLogin';
import StudentLogin from './pages/StudentLogin';
import RegisterSelection from './pages/RegisterSelection';
import InstructorRegister from './pages/InstructorRegister';
import StudentRegister from './pages/StudentRegister';
import AdminDashboard from './pages/AdminDashboard';
import InstructorDashboard from './pages/InstructorDashboard';
import StudentDashboard from './pages/StudentDashboard';
import CourseDetails from './pages/CourseDetails';
import AssessmentBuilder from './pages/AssessmentBuilder';
import AssessmentAttempt from './pages/AssessmentAttempt';
import LiveSessions from './pages/LiveSessions';
import Messages from './pages/Messages';
import Profile from './pages/Profile';
import InstructorsDirectory from './pages/InstructorsDirectory';

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname, hash]);

  return null;
}

function App() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <div className="app-layout">
        <Navbar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<LoginSelection />} />
            <Route path="/login/admin" element={<AdminLogin />} />
            <Route path="/login/instructor" element={<InstructorLogin />} />
            <Route path="/login/student" element={<StudentLogin />} />
            <Route path="/register" element={<RegisterSelection />} />
            <Route path="/register/instructor" element={<InstructorRegister />} />
            <Route path="/register/student" element={<StudentRegister />} />
            <Route path="/instructors" element={<InstructorsDirectory />} />

            {/* Role-protected Dashboards */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/instructor/dashboard"
              element={
                <ProtectedRoute allowedRoles={['instructor']}>
                  <InstructorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/dashboard"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/courses/:courseId"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor', 'student']}>
                  <CourseDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/assessments/:assessmentId"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor']}>
                  <AssessmentBuilder />
                </ProtectedRoute>
              }
            />
            <Route
              path="/assessments/:assessmentId/take"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <AssessmentAttempt />
                </ProtectedRoute>
              }
            />
            <Route
              path="/live-sessions"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor', 'student']}>
                  <LiveSessions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/messages"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor', 'student']}>
                  <Messages />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor', 'student']}>
                  <Profile />
                </ProtectedRoute>
              }
            />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}

export default App;
