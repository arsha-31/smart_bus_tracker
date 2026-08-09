import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import { useAuth } from './context/AuthContext';

import Login    from './pages/Login';
import Register from './pages/Register';
import AdminDashboard   from './pages/admin/AdminDashboard';
import DriverDashboard  from './pages/driver/DriverDashboard';
import StudentDashboard from './pages/student/StudentDashboard';
import ProfilePage     from './pages/Profile';

const RoleRedirect = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) {
    return <Navigate to={`/${user.role}`} replace />;
  }
  return children;
};

const App = () => {
  return (
    <ErrorBoundary>
      <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          {/* Global toast notifications */}
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#141c35',
                color: '#f1f5f9',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '12px',
                fontSize: '14px',
              },
              success: { iconTheme: { primary: '#10b981', secondary: '#0a0e1a' } },
              error:   { iconTheme: { primary: '#ef4444', secondary: '#0a0e1a' } },
            }}
          />

          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<RoleRedirect><Login /></RoleRedirect>} />
            <Route path="/register" element={<RoleRedirect><Register /></RoleRedirect>} />

            {/* Admin routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* Driver routes */}
            <Route
              path="/driver"
              element={
                <ProtectedRoute allowedRoles={['driver']}>
                  <DriverDashboard />
                </ProtectedRoute>
              }
            />

            {/* Student routes */}
            <Route
              path="/student"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />

            {/* Profile — all roles */}
            <Route
              path="/profile"
              element={
                <ProtectedRoute allowedRoles={['admin', 'driver', 'student']}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Root redirect */}
            <Route path="/" element={<RoleRedirect><Navigate to="/login" replace /></RoleRedirect>} />

            {/* 404 catch-all */}
            <Route
              path="*"
              element={
                <div className="min-h-screen bg-dark-900 flex items-center justify-center">
                  <div className="text-center animate-slide-up">
                    <div className="text-7xl mb-4">🚌</div>
                    <h1 className="text-4xl font-bold text-white mb-2">404</h1>
                    <p className="text-gray-400 mb-6">This route doesn't exist.</p>
                    <a href="/login" className="btn-primary inline-flex">Back to Login</a>
                  </div>
                </div>
              }
            />
          </Routes>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
};

export default App;
