import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listPosts, deletePost } from '../api';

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

  async function onDelete(id) {
    if (!confirm('Delete this post?')) return;
    await deletePost(id);
    refresh();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-semibold">Posts</h2>
        <Link to="/posts/new" className="bg-slate-900 text-white px-3 py-1.5 rounded text-sm font-medium">
          New post
        </Link>
      </div>
      {busy ? (
        <p className="text-slate-500">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-slate-500">No posts yet.</p>
      ) : (
        <ul className="bg-white rounded-lg shadow divide-y">
          {items.map((p) => (
            <li key={p.id} className="p-4 flex items-center justify-between">
              <div>
                <Link to={`/posts/${p.id}`} className="font-medium text-slate-900 hover:underline">
                  {p.title || '(untitled)'}
                </Link>
                <div className="text-xs text-slate-500 mt-1">
                  <span className={`mr-2 px-1.5 py-0.5 rounded ${p.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                    {p.status}
                  </span>
                  Updated {p.updated ? new Date(p.updated).toLocaleString() : '—'}
                </div>
              </div>
              <button
                onClick={() => onDelete(p.id)}
                className="text-sm text-red-600 hover:underline"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
