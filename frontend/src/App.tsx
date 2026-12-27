import { MotionConfig, motion } from 'motion/react';
import { useEffect } from 'react';
import { createHashRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { useAuth } from './auth/useAuth';
import { Nav } from './components/Nav';
import { TimerPill } from './components/StudyTimer';
import { EASE_OUT } from './lib/animation';
import { Loading } from './components/ui';
import { APP_NAME } from './config';
import { CalendarPage } from './pages/CalendarPage';
import { DashboardPage } from './pages/DashboardPage';
import { EntryPage } from './pages/EntryPage';
import { GoalsPage } from './pages/GoalsPage';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordResetPages';
import { RegisterPage } from './pages/RegisterPage';
import { SettingsPage } from './pages/SettingsPage';
import { StartPage } from './pages/StartPage';
import { WeekPage } from './pages/WeekPage';

function Shell() {
  const location = useLocation();
  return (
    <div className="lt lt-page flex flex-col">
      <Nav />
      <motion.div
        key={location.pathname}
        className="flex flex-1 flex-col"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
      >
        <Outlet />
      </motion.div>
    </div>
  );
}

function MembersOnly() {
  const { user, checking } = useAuth();
  if (checking) return <main className="wrap"><Loading /></main>;
  if (!user) return <Navigate to="/logowanie" replace />;
  return (
    <>
      <Outlet />
      <TimerPill />
    </>
  );
}

function GuestsOnly() {
  const { user, checking } = useAuth();
  if (checking) return <main className="wrap"><Loading /></main>;
  return user ? <Navigate to="/pulpit" replace /> : <Outlet />;
}

const router = createHashRouter([
  {
    element: <Shell />,
    children: [
      {
        element: <GuestsOnly />,
        children: [
          { path: '/', element: <StartPage /> },
          { path: '/logowanie', element: <LoginPage /> },
          { path: '/rejestracja', element: <RegisterPage /> },
          { path: '/zapomnialem-hasla', element: <ForgotPasswordPage /> },
        ],
      },
      { path: '/reset-hasla', element: <ResetPasswordPage /> },
      {
        element: <MembersOnly />,
        children: [
          { path: '/pulpit', element: <DashboardPage /> },
          { path: '/kalendarz', element: <CalendarPage /> },
          { path: '/cele', element: <GoalsPage /> },
          { path: '/tydzien', element: <WeekPage /> },
          { path: '/wpis', element: <EntryPage /> },
          { path: '/ustawienia', element: <SettingsPage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

export function App() {
  useEffect(() => {
    document.title = APP_NAME;
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </MotionConfig>
  );
}
