import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listSeasons, deleteSeason } from '../api';
import { Icon } from '../components/Icon.jsx';
import { ConfirmDialog } from '../components/Modal.jsx';

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function Seasons() {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(true);
  const [pendingDelete, setPendingDelete] = useState(null);
  const navigate = useNavigate();

  async function refresh() {
    setBusy(true);
    try {
      const j = await listSeasons();
      const sorted = [...(j.seasons || [])].sort((a, b) => (b.number || 0) - (a.number || 0));
      setItems(sorted);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  async function confirmDelete() {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    setPendingDelete(null);
    await deleteSeason(id);
    refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white tracking-tight">
            Seasons<span className="text-toxic-400 text-glow">.</span>
          </h1>
          <p className="text-sm text-emerald-200/60 mt-1">
            Creative direction · {items.length} {items.length === 1 ? 'era' : 'eras'}
          </p>
        </div>
        <Link
          to="/seasons/new"
          className="inline-flex items-center gap-2 bg-toxic-500 hover:bg-toxic-400 text-pitch-900 rounded-lg px-4 py-2.5 text-sm font-bold uppercase tracking-wider shadow-lg shadow-toxic-500/40 transition"
        >
          <Icon name="plus" />
          New season
        </Link>
      </div>

      {busy ? (
        <div className="glass rounded-2xl p-12 text-center text-emerald-200/40 font-mono text-sm">[ loading… ]</div>
      ) : items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid gap-3">
          {items.map((s) => (
            <SeasonCard
              key={s.id}
              season={s}
              onEdit={() => navigate(`/seasons/${s.id}`)}
              onDelete={() => setPendingDelete(s)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete season"
        message={pendingDelete ? `Season ${pendingDelete.number} — “${pendingDelete.title}” will be removed. Posts assigned to it will be unaffected but unlinked.` : ''}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

function SeasonCard({ season, onEdit, onDelete }) {
  return (
    <div className="glass rounded-2xl p-4 sm:p-5 flex items-start gap-4 hover:border-toxic-500/40 transition group">
      <button onClick={onEdit} className="flex-1 min-w-0 text-left">
        <div className="flex items-center gap-2 mb-1.5">
          <SeasonStatus status={season.status} />
          <span className="font-mono text-[10px] text-toxic-500/60 uppercase tracking-widest">S{String(season.number || 0).padStart(2, '0')}</span>
          {season.launch_date && (
            <span className="text-xs text-emerald-200/40 font-mono">
              · launched {dateFmt.format(new Date(season.launch_date))}
            </span>
          )}
        </div>
        <h3 className="font-semibold text-white text-base sm:text-lg group-hover:text-toxic-300 group-hover:text-glow transition truncate">
          Season {season.number || '—'}: {season.title}
        </h3>
        {season.description && (
          <p className="text-sm text-emerald-200/60 mt-1 line-clamp-2">{season.description}</p>
        )}
      </button>
      <div className="flex items-center gap-1.5 shrink-0">
        <IconButton onClick={onEdit} label="Edit" tone="neutral"><Icon name="edit" className="h-5 w-5" /></IconButton>
        <IconButton onClick={onDelete} label="Delete" tone="danger"><Icon name="trash" className="h-5 w-5" /></IconButton>
      </div>
    </div>
  );
}

function IconButton({ children, onClick, label, tone = 'neutral' }) {
  const tones = {
    neutral: 'text-emerald-200/70 hover:text-toxic-300 hover:bg-toxic-500/10 border-toxic-500/20',
    danger:  'text-rose-300 hover:text-rose-200 hover:bg-rose-500/15 border-rose-500/30',
  };
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border transition ${tones[tone]}`}
    >
      {children}
    </button>
  );
}

function SeasonStatus({ status }) {
  const map = {
    active:   { label: 'live',     cls: 'bg-toxic-500/15 text-toxic-300 ring-toxic-500/40 dot-toxic' },
    upcoming: { label: 'upcoming', cls: 'bg-cyan-500/15  text-cyan-300  ring-cyan-500/30 dot-cyan' },
    archived: { label: 'archived', cls: 'bg-slate-500/15 text-slate-300 ring-slate-500/30 dot-slate' },
  };
  const { label, cls } = map[status] || map.upcoming;
  const dotColor = status === 'active' ? 'bg-toxic-400 shadow-[0_0_8px] shadow-toxic-400'
    : status === 'upcoming' ? 'bg-cyan-400'
    : 'bg-slate-400';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest ring-1 ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {label}
    </span>
  );
}

function EmptyState() {
  return (
    <div className="glass rounded-2xl p-14 text-center">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-toxic-500/15 flex items-center justify-center mb-4 ring-1 ring-toxic-500/40 glow-toxic">
        <Icon name="list" className="h-6 w-6 text-toxic-300" />
      </div>
      <h3 className="font-semibold text-white text-lg">No seasons yet</h3>
      <p className="text-sm text-emerald-200/60 mt-1 font-mono">[ launch the first era ]</p>
      <Link
        to="/seasons/new"
        className="inline-flex items-center gap-1.5 mt-4 bg-toxic-500 hover:bg-toxic-400 text-pitch-900 rounded-lg px-4 py-2 text-sm font-bold uppercase tracking-wider shadow-lg shadow-toxic-500/40"
      >
        <Icon name="plus" />
        New season
      </Link>
    </div>
  );
}
