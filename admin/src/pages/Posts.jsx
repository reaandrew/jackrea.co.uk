import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listPosts, deletePost } from '../api';
import { Icon } from '../components/Icon.jsx';

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function Posts() {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(true);
  const navigate = useNavigate();

  async function refresh() {
    setBusy(true);
    try {
      const j = await listPosts();
      const sorted = [...(j.items || [])].sort((a, b) =>
        (b.updated || '').localeCompare(a.updated || ''),
      );
      setItems(sorted);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  async function onDelete(id, e) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm('Delete this post? This is permanent.')) return;
    await deletePost(id);
    refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white tracking-tight">Posts</h1>
          <p className="text-sm text-slate-400 mt-1">
            {items.length} {items.length === 1 ? 'post' : 'posts'}
          </p>
        </div>
        <Link
          to="/posts/new"
          className="inline-flex items-center gap-2 bg-gradient-to-r from-violet-500 to-cyan-400 hover:from-violet-400 hover:to-cyan-300 text-white rounded-lg px-4 py-2.5 text-sm font-medium shadow-lg shadow-violet-500/30 transition"
        >
          <Icon name="plus" />
          New post
        </Link>
      </div>

      {busy ? (
        <div className="glass rounded-2xl p-12 text-center text-slate-400">Loading…</div>
      ) : items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid gap-3">
          {items.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              onEdit={() => navigate(`/posts/${p.id}`)}
              onDelete={(e) => onDelete(p.id, e)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PostCard({ post, onEdit, onDelete }) {
  return (
    <div className="glass rounded-2xl p-4 sm:p-5 flex items-center gap-4 hover:border-violet-400/40 transition group">
      <button
        onClick={onEdit}
        className="flex-1 min-w-0 text-left"
      >
        <div className="flex items-center gap-2 mb-1.5">
          <StatusPill status={post.status} />
          {post.updated && (
            <span className="text-xs text-slate-500">
              {dateFmt.format(new Date(post.updated))}
            </span>
          )}
        </div>
        <h3 className="font-semibold text-white text-base sm:text-lg group-hover:text-cyan-300 transition truncate">
          {post.title || '(untitled)'}
        </h3>
        {post.slug && (
          <p className="text-xs text-slate-500 mt-0.5 font-mono truncate">/{post.slug}</p>
        )}
      </button>
      <div className="flex items-center gap-1.5 shrink-0">
        <IconButton onClick={onEdit} label="Edit" tone="neutral">
          <Icon name="edit" className="h-5 w-5" />
        </IconButton>
        <IconButton onClick={onDelete} label="Delete" tone="danger">
          <Icon name="trash" className="h-5 w-5" />
        </IconButton>
      </div>
    </div>
  );
}

function IconButton({ children, onClick, label, tone = 'neutral' }) {
  const tones = {
    neutral: 'text-slate-300 hover:text-white hover:bg-white/10 border-white/10',
    danger:  'text-rose-300 hover:text-rose-200 hover:bg-rose-500/15 border-rose-500/20',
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

function StatusPill({ status }) {
  const styles = status === 'published'
    ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
    : 'bg-amber-500/15 text-amber-300 ring-amber-500/30';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium uppercase tracking-wider ring-1 ${styles}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${status === 'published' ? 'bg-emerald-400 shadow-[0_0_6px] shadow-emerald-400' : 'bg-amber-400 shadow-[0_0_6px] shadow-amber-400'}`} />
      {status}
    </span>
  );
}

function EmptyState() {
  return (
    <div className="glass rounded-2xl p-14 text-center">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-gradient-to-br from-violet-500/30 to-cyan-400/20 flex items-center justify-center mb-4 ring-1 ring-violet-400/30">
        <Icon name="list" className="h-6 w-6 text-violet-300" />
      </div>
      <h3 className="font-semibold text-white text-lg">No posts yet</h3>
      <p className="text-sm text-slate-400 mt-1">Create your first post to get started.</p>
      <Link
        to="/posts/new"
        className="inline-flex items-center gap-1.5 mt-4 bg-gradient-to-r from-violet-500 to-cyan-400 hover:from-violet-400 hover:to-cyan-300 text-white rounded-lg px-4 py-2 text-sm font-medium shadow-lg shadow-violet-500/30"
      >
        <Icon name="plus" />
        New post
      </Link>
    </div>
  );
}
