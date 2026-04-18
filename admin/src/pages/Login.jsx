import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login } from '../api';

export default function Login() {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await login(pw);
      navigate('/');
    } catch {
      setErr('Wrong password');
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-gradient-to-br from-ink-50 via-brand-50 to-ink-100">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500 text-white text-lg font-bold shadow-sm">
            JB
          </span>
          <h1 className="mt-3 text-2xl font-semibold text-ink-900">Jack's Blog</h1>
          <p className="text-sm text-ink-500">Sign in to manage posts</p>
        </div>
        <form onSubmit={submit} className="bg-white rounded-2xl shadow-sm ring-1 ring-ink-200 p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-ink-700 mb-1.5">Password</label>
            <input
              type="password"
              autoFocus
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="w-full bg-ink-50 border border-ink-200 rounded-lg px-3 py-2.5 text-ink-900 placeholder-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
            />
          </div>
          {err && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
              {err}
            </div>
          )}
          <button
            type="submit"
            disabled={busy || !pw}
            className="w-full bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white rounded-lg py-2.5 font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
