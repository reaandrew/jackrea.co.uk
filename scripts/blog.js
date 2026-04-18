const API = 'https://api.jackrea.co.uk';

const dateFmt = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: 'long', day: 'numeric' });

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

async function fetchPost(id) {
  const res = await fetch(`${API}/posts/${id}`);
  if (!res.ok) throw new Error('post fetch failed');
  return res.json();
}

function renderArticle(post) {
  const article = document.createElement('article');
  article.className = 'mb-6 border-b pb-4 border-blue-400';
  const published = post.published ? new Date(post.published) : null;
  const updated = post.updated ? new Date(post.updated) : null;
  article.innerHTML = `
    <h2 class="text-2xl font-bold text-blue-700">${escapeHtml(post.title || '(untitled)')}</h2>
    ${post.summary ? `<p class="text-slate-700 mt-1">${escapeHtml(post.summary)}</p>` : ''}
    <div class="prose max-w-none mt-2">${post.content || ''}</div>
    <p class="text-sm text-gray-500 mt-2">
      Published on: ${published ? dateFmt.format(published) : '—'}
      ${updated && published && updated.getTime() !== published.getTime() ? ` · Updated ${dateFmt.format(updated)}` : ''}
    </p>
  `;
  return article;
}

async function load() {
  const main = document.querySelector('main');
  if (!main) return;
  main.innerHTML = '<p class="text-slate-500">Loading posts…</p>';
  try {
    const list = await fetch(`${API}/posts`).then((r) => r.json());
    const summaries = list.posts || [];
    if (summaries.length === 0) {
      main.innerHTML = '<p class="text-slate-500">No posts yet.</p>';
      return;
    }
    const fulls = await Promise.all(summaries.map((p) => fetchPost(p.id).catch(() => null)));
    main.innerHTML = '';
    fulls.filter(Boolean).forEach((p) => main.appendChild(renderArticle(p)));
  } catch (err) {
    console.error(err);
    main.innerHTML = '<p class="text-red-600">Couldn\'t load posts.</p>';
  }
}

document.addEventListener('DOMContentLoaded', load);
