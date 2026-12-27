import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { Brand } from './ui';

const MEMBER_LINKS = [
  { to: '/pulpit', label: 'Pulpit' },
  { to: '/kalendarz', label: 'Kalendarz' },
  { to: '/cele', label: 'Cele' },
  { to: '/tydzien', label: 'Tydzień' },
];

const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'nav-link is-active' : 'nav-link');

export function Nav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === location.pathname;
  const setMenuOpen = (isOpen: boolean) => setMenuOpenOn(isOpen ? location.pathname : null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpenOn(null);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [menuOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="px-6 pt-4">
      <nav className="card relative mx-auto flex max-w-[1120px] flex-wrap items-center gap-x-5 gap-y-3 py-2.5 pr-3 pl-5" aria-label="Główna nawigacja">
        <Link to={user ? '/pulpit' : '/'} className="mr-auto flex items-center gap-2.5 text-text no-underline hover:text-text">
          <Brand size={26} />
        </Link>

        {user ? (
          <>
            <div className="flex flex-wrap gap-1">
              {MEMBER_LINKS.map((link) => (
                <NavLink key={link.to} to={link.to} className={linkClass}>{link.label}</NavLink>
              ))}
            </div>
            <Link to="/wpis" className="btn btn-primary">+ Dodaj wpis</Link>
          </>
        ) : (
          <div className="flex flex-wrap gap-1">
            <NavLink to="/logowanie" className={linkClass}>Logowanie</NavLink>
            <NavLink to="/rejestracja" className={linkClass}>Rejestracja</NavLink>
          </div>
        )}

        <div ref={menuRef}>
          <button
            type="button"
            className="grid size-11 cursor-pointer place-items-center rounded-full border border-line bg-surface-2 p-0 text-text-2"
            aria-label="Menu konta"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
              strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
            </svg>
          </button>

          <AnimatePresence>
          {menuOpen && (
            <motion.div
              className="card absolute top-[calc(100%+8px)] right-0 z-10 w-[220px] p-2 shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
              style={{ originX: 1, originY: 0 }}
              initial={{ opacity: 0, scale: 0.95, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              {user ? (
                <>
                  <div className="mb-1.5 flex items-center gap-2.5 border-b border-line px-2.5 pt-2 pb-3">
                    <span className="grid size-8 place-items-center rounded-full bg-ui-soft font-bold text-ui">{user.name.charAt(0).toUpperCase()}</span>
                    <div className="flex flex-col">
                      <strong>{user.name} {user.last_name}</strong>
                      <span className="text-xs text-text-3">{user.email}</span>
                    </div>
                  </div>
                  <Link to="/ustawienia" className="flex w-full min-h-10 items-center rounded-[10px] px-3.5 font-medium text-text no-underline hover:bg-surface-2 hover:text-text cursor-pointer">Ustawienia</Link>
                  <button type="button" className="flex w-full min-h-10 items-center rounded-[10px] px-3.5 font-medium text-text no-underline hover:bg-surface-2 hover:text-text cursor-pointer" onClick={handleLogout}>Wyloguj</button>
                </>
              ) : (
                <>
                  <Link to="/logowanie" className="flex w-full min-h-10 items-center rounded-[10px] px-3.5 font-medium text-text no-underline hover:bg-surface-2 hover:text-text cursor-pointer">Zaloguj się</Link>
                  <Link to="/rejestracja" className="flex w-full min-h-10 items-center rounded-[10px] px-3.5 font-medium text-text no-underline hover:bg-surface-2 hover:text-text cursor-pointer">Załóż konto</Link>
                </>
              )}
            </motion.div>
          )}
          </AnimatePresence>
        </div>
      </nav>
    </header>
  );
}
