import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { isAuthed, clearToken } from './api';
import Login from './pages/Login.jsx';
import Posts from './pages/Posts.jsx';
import Editor from './pages/Editor.jsx';
import { Icon } from './components/Icon.jsx';

function RequireAuth({ children }) {
  return isAuthed() ? children : <Navigate to="/login" replace />;
}

function Shell({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const onLogin = location.pathname === '/login';

  if (onLogin) return <>{children}</>;

  return (
    <div className="min-h-screen flex">
      <aside className="hidden md:flex md:flex-col w-64 fixed inset-y-4 left-4 rounded-2xl glass-strong overflow-hidden">
        <div className="px-5 py-5 flex items-center gap-3 border-b border-white/5">
          <span className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 text-white text-base font-bold shadow-lg shadow-violet-500/30">
            JB
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-night-500" />
          </span>
          <div>
            <div className="text-sm font-semibold text-white">Jack's Blog</div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Admin</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 text-sm">
          <NavItem to="/" label="Posts" icon="list" end />
          <NavItem to="/posts/new" label="New post" icon="plus" />
        </nav>

        <div className="p-3 border-t border-white/5 space-y-1">
          <a
            href="https://blog.jackrea.co.uk"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-white/5 hover:text-white transition"
          >
            <Icon name="external" className="h-4 w-4" />
            <span>Visit site</span>
          </a>
          <button
            onClick={() => { clearToken(); navigate('/login'); }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-400 hover:bg-white/5 hover:text-white transition"
          >
            <Icon name="logout" className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 md:pl-72">
        <header className="md:hidden sticky top-0 z-20 m-3 rounded-xl glass-strong px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-violet-500 to-cyan-400 text-white text-xs font-bold">JB</span>
            <span className="font-semibold text-white text-sm">Jack's Blog Admin</span>
          </div>
          <button
            onClick={() => { clearToken(); navigate('/login'); }}
            className="text-xs text-slate-300"
          >
            Sign out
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
        `relative flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition group ${
          isActive
            ? 'bg-gradient-to-r from-violet-500/20 to-cyan-400/10 text-white border border-violet-400/30'
            : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-0.5 rounded-r bg-gradient-to-b from-violet-400 to-cyan-400" />}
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
