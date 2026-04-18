import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listPosts, deletePost } from '../api';

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function Posts() {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(true);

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
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Posts</h1>
          <p className="text-sm text-ink-500 mt-0.5">{items.length} {items.length === 1 ? 'post' : 'posts'}</p>
        </div>
        <Link
          to="/posts/new"
          className="inline-flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-3.5 py-2 text-sm font-medium shadow-sm transition"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
          New post
        </Link>
      </div>

      {busy ? (
        <div className="bg-white rounded-xl ring-1 ring-ink-200 p-12 text-center text-ink-400">Loading…</div>
      ) : items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="bg-white rounded-xl ring-1 ring-ink-200 divide-y divide-ink-100 overflow-hidden">
          {items.map((p) => (
            <Link
              key={p.id}
              to={`/posts/${p.id}`}
              className="group flex items-start gap-4 p-4 sm:p-5 hover:bg-ink-50 transition"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <StatusPill status={p.status} />
                  {p.updated && (
                    <span className="text-xs text-ink-400">
                      Updated {dateFmt.format(new Date(p.updated))}
                    </span>
                  )}
                </div>
                <h3 className="font-semibold text-ink-900 group-hover:text-brand-700 transition truncate">
                  {p.title || '(untitled)'}
                </h3>
                {p.slug && (
                  <p className="text-xs text-ink-500 mt-0.5 truncate">/{p.slug}</p>
                )}
              </div>
              <button
                onClick={(e) => onDelete(p.id, e)}
                className="opacity-0 group-hover:opacity-100 transition text-xs text-red-600 hover:text-red-800 px-2 py-1 rounded hover:bg-red-50"
              >
                Delete
              </button>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusPill({ status }) {
  const styles = status === 'published'
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    : 'bg-amber-50 text-amber-700 ring-amber-200';
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ring-1 ${styles}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${status === 'published' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      {status}
    </span>
  );
}

function EmptyState() {
  return (
    <div className="bg-white rounded-xl ring-1 ring-ink-200 p-12 text-center">
      <div className="mx-auto h-12 w-12 rounded-full bg-brand-100 flex items-center justify-center mb-3">
        <svg className="h-6 w-6 text-brand-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 6h16M4 12h16M4 18h10" strokeLinecap="round" /></svg>
      </div>
      <h3 className="font-semibold text-ink-900">No posts yet</h3>
      <p className="text-sm text-ink-500 mt-1">Create your first post to get started.</p>
      <Link
        to="/posts/new"
        className="inline-block mt-4 bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-4 py-2 text-sm font-medium"
      >
        New post
      </Link>
    </div>
  );
}
