import { useState, useLayoutEffect, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import Login from './components/Login';
import Register from './components/Register';
import BoardView from './components/BoardView';
import { api, setUnauthorizedHandler } from './api';
import { ROUTES, THEME, THEME_STORAGE_KEY } from './constants';
import './App.css';

/**
 * The screens and their addresses:
 *   /login, /register        the forms; a logged-in user is sent on to the boards
 *   /boards/:boardId         a board; /boards alone opens the last open board (or the first one)
 *   anything else            /boards
 * The board pages need a login: without one they send to /login and come back after it.
 */
export default function App() {
  // the login cookie is invisible to the page, so at the start we do not know whether we are logged in: ask the backend
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState(null);
  const [theme, setTheme] = useState(() =>
    localStorage.getItem(THEME_STORAGE_KEY) === THEME.DARK ? THEME.DARK : THEME.LIGHT
  );
  const navigate = useNavigate();

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // the login expired or was ended: the board page sends to the login page (and remembers where it was)
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
  }, []);

  // on every start and after a page reload: "who am I?" - a valid cookie gives the user back, otherwise 401
  useEffect(() => {
    let cancelled = false;
    api.me()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === THEME.LIGHT ? THEME.DARK : THEME.LIGHT;
    setTheme(nextTheme);
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // even if the request failed, the user leaves this page; a dead login is dropped by the backend on its own
    }
    navigate(ROUTES.LOGIN, { replace: true });
    setUser(null);
  };

  if (checking) {
    return <div className="auth-container">Loading…</div>;
  }

  return (
      <Routes>
        <Route
            path={ROUTES.LOGIN}
            element={user ? <AfterLogin /> : (
                <Login onSwitchToRegister={() => navigate(ROUTES.REGISTER)} onLoginSuccess={setUser} />
            )}
        />
        <Route
            path={ROUTES.REGISTER}
            element={user ? <AfterLogin /> : (
                <Register onSwitchToLogin={() => navigate(ROUTES.LOGIN)} onRegisterSuccess={setUser} />
            )}
        />
        <Route
            path={ROUTES.BOARD}
            element={user ? (
                <BoardView user={user} theme={theme} toggleTheme={toggleTheme} onLogout={handleLogout} />
            ) : <ToLogin />}
        />
        <Route path="*" element={<Navigate to={ROUTES.BOARDS} replace />} />
      </Routes>
  );
}

/** Logged in on the login page: back to the page that sent here (kept in the state of the address), or to the boards. */
function AfterLogin() {
  const from = useLocation().state?.from;
  return <Navigate to={typeof from === 'string' && from.startsWith(ROUTES.BOARDS) ? from : ROUTES.BOARDS} replace />;
}

/** A board page without a login: to the login page, remembering the address to return to. */
function ToLogin() {
  const { pathname } = useLocation();
  return <Navigate to={ROUTES.LOGIN} replace state={{ from: pathname }} />;
}
