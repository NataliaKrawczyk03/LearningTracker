import { MotionConfig, motion } from 'motion/react';
import { createHashRouter, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { Nav } from './components/Nav';
import { EASE_OUT } from './lib/animation';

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

function Placeholder() {
  return (
    <main className="wrap pt-10">
      <h1 className="display text-[34px]">LearningTracker</h1>
      <p className="mt-1.5 text-text-2">Szkielet aplikacji: wygląd i nawigacja. Ekrany dochodzą w kolejnych zadaniach.</p>
    </main>
  );
}

const router = createHashRouter([{ element: <Shell />, children: [{ path: '*', element: <Placeholder /> }] }]);

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </MotionConfig>
  );
}
