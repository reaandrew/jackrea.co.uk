import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { isAuthed, clearToken } from './api';
import Login from './pages/Login.jsx';
import Posts from './pages/Posts.jsx';
import Editor from './pages/Editor.jsx';

function RequireAuth({ children }) {
  return isAuthed() ? children : <Navigate to="/login" replace />;
}

function Shell({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const onLogin = location.pathname === '/login';

  if (onLogin) {
    return <div className="min-h-screen bg-ink-50">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-ink-50 flex">
      <aside className="hidden md:flex md:flex-col w-60 bg-ink-900 text-ink-100 fixed inset-y-0">
        <div className="px-5 py-5 flex items-center gap-2 border-b border-ink-800">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand-500 text-white text-base">JB</span>
          <div>
            <div className="text-sm font-semibold text-white">Jack's Blog</div>
            <div className="text-xs text-ink-400">Admin</div>
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 text-sm">
          <NavItem to="/" label="Posts" icon={IconPosts} end />
          <NavItem to="/posts/new" label="New post" icon={IconPlus} />
        </nav>
        <div className="p-3 border-t border-ink-800">
          <a
            href="https://blog.jackrea.co.uk"
            target="_blank"
            rel="noreferrer"
            className="block w-full text-center text-xs text-ink-300 hover:text-white py-2 rounded hover:bg-ink-800 transition"
          >
            Visit site ↗
          </a>
          <button
            onClick={() => { clearToken(); navigate('/login'); }}
            className="mt-1 w-full text-xs text-ink-400 hover:text-white py-2 rounded hover:bg-ink-800 transition"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex-1 md:ml-60">
        <header className="md:hidden bg-ink-900 text-white px-4 py-3 flex items-center justify-between">
          <span className="font-semibold">Jack's Blog Admin</span>
          <button
            onClick={() => { clearToken(); navigate('/login'); }}
            className="text-xs text-ink-300"
          >
            Sign out
          </button>
        </header>
        <main className="px-4 sm:px-8 py-8 max-w-5xl mx-auto">{children}</main>
      </div>
    </div>
  );
}

function NavItem({ to, label, icon: Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex items-center gap-2.5 px-3 py-2 rounded-md transition ${
          isActive
            ? 'bg-brand-500 text-white shadow-sm'
            : 'text-ink-300 hover:bg-ink-800 hover:text-white'
        }`
      }
    >
      <Icon className="h-4 w-4" />
      <span>{label}</span>
    </NavLink>
  );
}

function IconPosts(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  );
}

function IconPlus(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 5v14M5 12h14" />
    </svg>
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
