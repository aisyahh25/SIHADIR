import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, ROLE_HOME, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import TeachersPage from './pages/TeachersPage';
import ClassesPage from './pages/ClassesPage';
import StudentsPage from './pages/StudentsPage';
import SchedulesPage from './pages/SchedulesPage';
import BarcodesPage from './pages/BarcodesPage';
import ScanCheckPage from './pages/ScanCheckPage';

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Memuat sesi SIHADIR...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />;
  }

  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<HomeRedirect />} />

          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/petugas/dashboard"
            element={
              <ProtectedRoute allowedRoles={['petugas']}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wali-kelas/dashboard"
            element={
              <ProtectedRoute allowedRoles={['wali_kelas']}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/guru-bk/dashboard"
            element={
              <ProtectedRoute allowedRoles={['guru_bk']}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/kepsek/dashboard"
            element={
              <ProtectedRoute allowedRoles={['kepsek']}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/users"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <UsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teachers"
            element={
              <ProtectedRoute allowedRoles={['admin', 'kepsek']}>
                <TeachersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/classes"
            element={
              <ProtectedRoute allowedRoles={['admin', 'petugas', 'wali_kelas', 'guru_bk', 'kepsek']}>
                <ClassesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/students"
            element={
              <ProtectedRoute allowedRoles={['admin', 'wali_kelas', 'guru_bk', 'kepsek']}>
                <StudentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/schedules"
            element={
              <ProtectedRoute allowedRoles={['admin', 'petugas', 'wali_kelas', 'guru_bk', 'kepsek']}>
                <SchedulesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/barcodes"
            element={
              <ProtectedRoute allowedRoles={['admin', 'wali_kelas', 'kepsek']}>
                <BarcodesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/scan-check"
            element={
              <ProtectedRoute allowedRoles={['admin', 'petugas']}>
                <ScanCheckPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
