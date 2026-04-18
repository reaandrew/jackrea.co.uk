import { Navigate, Route, Routes, Link, useNavigate } from 'react-router-dom';
import { isAuthed, clearToken } from './api';
import Login from './pages/Login.jsx';
import Posts from './pages/Posts.jsx';
import Editor from './pages/Editor.jsx';

function RequireAuth({ children }) {
  return isAuthed() ? children : <Navigate to="/login" replace />;
}

function Layout({ children }) {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-slate-900 text-white">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" className="font-semibold">Jack's Blog Admin</Link>
          {isAuthed() && (
            <button
              onClick={() => { clearToken(); navigate('/login'); }}
              className="text-sm text-slate-300 hover:text-white"
            >
              Sign out
            </button>
          )}
        </div>
      </header>
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-6">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<RequireAuth><Posts /></RequireAuth>} />
        <Route path="/posts/new" element={<RequireAuth><Editor /></RequireAuth>} />
        <Route path="/posts/:id" element={<RequireAuth><Editor /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
