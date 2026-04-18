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
      setErr('Access denied');
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="relative inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-toxic-500 text-pitch-900 text-lg font-black shadow-2xl shadow-toxic-500/40">
            JB
            <span className="absolute -inset-2 rounded-2xl bg-toxic-500/30 blur-xl -z-10" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold text-white tracking-tight">
            Jack's Blog<span className="text-toxic-400 text-glow">.</span>
          </h1>
          <p className="text-xs uppercase tracking-widest text-toxic-400 text-glow mt-1">// secure console</p>
        </div>
        <form onSubmit={submit} className="glass-strong rounded-2xl p-6 space-y-4 glow-toxic">
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-toxic-400 mb-1.5 font-bold">Passphrase</label>
            <input
              type="password"
              autoFocus
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="input-dark w-full rounded-lg px-3 py-2.5 font-mono"
            />
          </div>
          {err && (
            <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2 font-mono">
              [ {err} ]
            </div>
          )}
          <button
            type="submit"
            disabled={busy || !pw}
            className="w-full bg-toxic-500 hover:bg-toxic-400 text-pitch-900 rounded-lg py-2.5 font-bold uppercase tracking-widest transition disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-toxic-500/40"
          >
            {busy ? 'Authenticating…' : 'Connect'}
          </button>
        </form>
        <p className="text-center text-[10px] uppercase tracking-widest text-toxic-500/40 mt-6 font-mono">
          jackrea.co.uk · v1
        </p>
      </div>
    </div>
  );
}
