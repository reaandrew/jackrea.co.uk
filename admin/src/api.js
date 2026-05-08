const API = import.meta.env.VITE_API_BASE || 'https://api.jackrea.co.uk';
const TOKEN_KEY = 'jackrea-blog-token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(t) {
  localStorage.setItem(TOKEN_KEY, t);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function isAuthed() {
  return !!getToken();
}

async function request(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body && !(opts.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${API}${path}`, { ...opts, headers });
  if (res.status === 401) {
    clearToken();
    throw new Error('unauthorized');
  }
  return res;
}

export async function login(password) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw new Error('login failed');
  const json = await res.json();
  setToken(json.token);
  return json;
}

export async function listPosts() {
  const res = await request('/micropub');
  if (!res.ok) throw new Error('list failed');
  return res.json();
}

export async function getPost(id) {
  const url = `https://api.jackrea.co.uk/posts/${id}`;
  const res = await request(`/micropub?q=source&url=${encodeURIComponent(`https://blog.jackrea.co.uk/posts/${id}`)}`);
  if (!res.ok) throw new Error('get failed');
  const json = await res.json();
  return {
    id,
    title: firstProp(json, 'name'),
    content: firstProp(json, 'content'),
    summary: firstProp(json, 'summary'),
    status: firstProp(json, 'post-status') || 'published',
    slug: firstProp(json, 'mp-slug'),
    categories: arrayProp(json, 'category'),
    season_id: firstProp(json, 'mp-season'),
    deck: firstProp(json, 'mp-deck'),
  };
}

function firstProp(j, k) {
  return j?.properties?.[k]?.[0] ?? '';
}

function arrayProp(j, k) {
  return j?.properties?.[k] ?? [];
}

export async function createPost({ title, content, status, slug, summary, categories, season_id, deck }) {
  const body = {
    type: ['h-entry'],
    properties: {
      name: [title],
      content: [content],
      summary: summary ? [summary] : undefined,
      'post-status': [status || 'published'],
      'mp-slug': slug ? [slug] : undefined,
      category: categories?.length ? categories : undefined,
      'mp-season': season_id ? [season_id] : undefined,
      'mp-deck': deck ? [deck] : undefined,
    },
  };
  Object.keys(body.properties).forEach((k) => body.properties[k] === undefined && delete body.properties[k]);
  const res = await request('/micropub', { method: 'POST', body: JSON.stringify(body) });
  if (!res.ok) throw new Error('create failed');
  const loc = res.headers.get('Location') || '';
  const id = loc.split('/').pop();
  return { id, location: loc };
}

export async function updatePost(id, props) {
  const url = `https://blog.jackrea.co.uk/posts/${id}`;
  const replace = {};
  if (props.title !== undefined) replace.name = [props.title];
  if (props.content !== undefined) replace.content = [props.content];
  if (props.summary !== undefined) replace.summary = [props.summary];
  if (props.status !== undefined) replace['post-status'] = [props.status];
  if (props.slug !== undefined) replace['mp-slug'] = [props.slug];
  if (props.categories !== undefined) replace.category = props.categories;
  if (props.season_id !== undefined) replace['mp-season'] = [props.season_id];
  if (props.deck !== undefined) replace['mp-deck'] = [props.deck];
  const body = { action: 'update', url, replace };
  const res = await request('/micropub', { method: 'POST', body: JSON.stringify(body) });
  if (!res.ok) throw new Error('update failed');
}

export async function deletePost(id) {
  const url = `https://blog.jackrea.co.uk/posts/${id}`;
  const res = await request('/micropub', {
    method: 'POST',
    body: JSON.stringify({ action: 'delete', url }),
  });
  if (!res.ok) throw new Error('delete failed');
}

export async function uploadMedia(file) {
  const fd = new FormData();
  fd.append('file', file);
  const res = await request('/micropub/media', { method: 'POST', body: fd });
  if (!res.ok) throw new Error('upload failed');
  return res.headers.get('Location');
}

// Seasons (admin)
export async function listSeasons() {
  const res = await request('/admin/seasons');
  if (!res.ok) throw new Error('seasons list failed');
  return res.json();
}

export async function getSeason(id) {
  const res = await request(`/admin/seasons/${id}`);
  if (!res.ok) throw new Error('season get failed');
  return res.json();
}

export async function createSeason(data) {
  const res = await request('/admin/seasons', { method: 'POST', body: JSON.stringify(data) });
  if (!res.ok) throw new Error('season create failed');
  return res.json();
}

export async function updateSeason(id, data) {
  const res = await request(`/admin/seasons/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  if (!res.ok) throw new Error('season update failed');
  return res.json();
}

export async function deleteSeason(id) {
  const res = await request(`/admin/seasons/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('season delete failed');
}

// Public season endpoints (used by the admin to mirror the public view)
const API_BASE = import.meta.env.VITE_API_BASE || 'https://api.jackrea.co.uk';

export async function getActiveSeason() {
  const res = await fetch(`${API_BASE}/seasons/scope/active`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('active season fetch failed');
  return res.json();
}
