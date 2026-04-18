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
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="relative inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 text-white text-lg font-bold shadow-2xl shadow-violet-500/40">
            JB
            <span className="absolute -inset-2 rounded-2xl bg-gradient-to-br from-violet-500/30 to-cyan-400/20 blur-xl -z-10" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold text-white tracking-tight">Jack's Blog</h1>
          <p className="text-sm text-slate-400 mt-1">Sign in to your console</p>
        </div>
        <form onSubmit={submit} className="glass-strong rounded-2xl p-6 space-y-4 glow-violet">
          <div>
            <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1.5">Password</label>
            <input
              type="password"
              autoFocus
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="input-dark w-full rounded-lg px-3 py-2.5"
            />
          </div>
          {err && (
            <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              {err}
            </div>
          )}
          <button
            type="submit"
            disabled={busy || !pw}
            className="w-full bg-gradient-to-r from-violet-500 to-cyan-400 hover:from-violet-400 hover:to-cyan-300 text-white rounded-lg py-2.5 font-medium transition disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-violet-500/30"
          >
            {busy ? 'Signing in…' : 'Enter'}
          </button>
        </form>
        <p className="text-center text-xs text-slate-500 mt-6">
          jackrea.co.uk · admin console
        </p>
      </div>
    </div>
  );
}
