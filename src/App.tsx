import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { ThemeProvider } from './lib/theme';
import AppLayout from './components/AppLayout';
import AuthScreen from './pages/AuthScreen';
import Dashboard from './pages/Dashboard';
import Students from './pages/Students';
import Classes from './pages/Classes';
import AttendancePage from './pages/Attendance';
import Exams from './pages/Exams';
import Fees from './pages/Fees';
import Staff from './pages/Staff';
import Terms from './pages/Terms';
import Announcements from './pages/Announcements';
import Settings from './pages/Settings';
import { Spinner } from './components/ui';

function ProtectedApp() {
  const { profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-slate-950">
        <Spinner className="h-10 w-10 text-primary-600" />
      </div>
    );
  }
  if (!profile) return <AuthScreen />;

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/students" element={<Students />} />
        <Route path="/classes" element={<Classes />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/exams" element={<Exams />} />
        <Route path="/fees" element={<Fees />} />
        <Route path="/staff" element={<Staff />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <HashRouter>
          <ProtectedApp />
        </HashRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
