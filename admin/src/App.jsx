import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { isAuthed, clearToken, getActiveSeason } from './api';
import Login from './pages/Login.jsx';
import Posts from './pages/Posts.jsx';
import Editor from './pages/Editor.jsx';
import Seasons from './pages/Seasons.jsx';
import SeasonEditor from './pages/SeasonEditor.jsx';
import { Icon } from './components/Icon.jsx';

function RequireAuth({ children }) {
  return isAuthed() ? children : <Navigate to="/login" replace />;
}

function Shell({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const onLogin = location.pathname === '/login';
  const [active, setActive] = useState(null);

  useEffect(() => {
    if (onLogin || !isAuthed()) return;
    getActiveSeason().then(setActive).catch(() => setActive(null));
  }, [onLogin, location.pathname]);

  if (onLogin) return <>{children}</>;

  return (
    <div className="min-h-screen flex">
      <aside className="hidden md:flex md:flex-col w-64 fixed inset-y-4 left-4 rounded-2xl glass-strong overflow-hidden">
        <div className="px-5 py-5 flex items-center gap-3 border-b border-toxic-500/10">
          <span className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl bg-toxic-500 text-pitch-900 text-base font-black shadow-lg shadow-toxic-500/40">
            JB
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-toxic-300 ring-2 ring-pitch-900 shadow-[0_0_8px] shadow-toxic-400" />
          </span>
          <div>
            <div className="text-sm font-semibold text-white">Jack's Blog</div>
            <div className="text-[10px] uppercase tracking-widest text-toxic-400 text-glow">// admin</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 text-sm">
          <NavItem to="/" label="Posts" icon="list" end />
          <NavItem to="/posts/new" label="New post" icon="plus" />
          <div className="px-3 pt-4 pb-1 text-[10px] uppercase tracking-widest text-emerald-200/30 font-mono">// seasons</div>
          <NavItem to="/seasons" label="All seasons" icon="list" end />
          <NavItem to="/seasons/new" label="New season" icon="plus" />
          {active && (
            <div className="mt-3 mx-1 rounded-lg border border-toxic-500/30 bg-toxic-500/8 p-2.5">
              <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-widest text-toxic-400 text-glow font-bold">
                <span className="h-1.5 w-1.5 rounded-full bg-toxic-400 shadow-[0_0_8px] shadow-toxic-400" />
                Live
              </div>
              <div className="mt-1 text-xs text-emerald-100/90 font-semibold truncate">
                Season {active.number}: {active.title}
              </div>
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-toxic-500/10 space-y-1">
          <a
            href="https://blog.jackrea.co.uk"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-emerald-200/70 hover:bg-toxic-500/10 hover:text-toxic-300 transition"
          >
            <Icon name="external" className="h-4 w-4" />
            <span>Visit site</span>
          </a>
          <button
            onClick={() => { clearToken(); navigate('/login'); }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-emerald-200/50 hover:bg-toxic-500/10 hover:text-toxic-300 transition"
          >
            <Icon name="logout" className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 md:pl-72">
        <header className="md:hidden sticky top-0 z-20 m-3 rounded-xl glass-strong px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-toxic-500 text-pitch-900 text-xs font-black">JB</span>
            <span className="font-semibold text-white text-sm">Jack's Blog<span className="text-toxic-400 text-glow">.</span></span>
          </div>
          <button
            onClick={() => { clearToken(); navigate('/login'); }}
            aria-label="Sign out"
            className="text-emerald-200/70 hover:text-toxic-300"
          >
            <Icon name="logout" className="h-5 w-5" />
          </button>
        </header>
        <main className="px-4 sm:px-8 py-6 sm:py-10 max-w-5xl mx-auto">{children}</main>
      </div>
    </div>
  );
}

function NavItem({ to, label, icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `relative flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition group border ${
          isActive
            ? 'bg-toxic-500/12 text-toxic-300 border-toxic-500/35 text-glow'
            : 'text-emerald-200/70 hover:bg-toxic-500/8 hover:text-toxic-300 border-transparent'
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-0.5 rounded-r bg-toxic-400 shadow-[0_0_8px] shadow-toxic-400" />}
          <Icon name={icon} className="h-4 w-4" />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<RequireAuth><Posts /></RequireAuth>} />
        <Route path="/posts/new" element={<RequireAuth><Editor /></RequireAuth>} />
        <Route path="/posts/:id" element={<RequireAuth><Editor /></RequireAuth>} />
        <Route path="/seasons" element={<RequireAuth><Seasons /></RequireAuth>} />
        <Route path="/seasons/new" element={<RequireAuth><SeasonEditor /></RequireAuth>} />
        <Route path="/seasons/:id" element={<RequireAuth><SeasonEditor /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
