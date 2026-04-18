const API = 'https://api.jackrea.co.uk';

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function roman(n) {
  const map = [['M',1000],['CM',900],['D',500],['CD',400],['C',100],['XC',90],['L',50],['XL',40],['X',10],['IX',9],['V',5],['IV',4],['I',1]];
  let out = '';
  for (const [s, v] of map) { while (n >= v) { out += s; n -= v; } }
  return out || 'I';
}

async function fetchActiveSeason() {
  try {
    const r = await fetch(`${API}/seasons/scope/active`);
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

async function fetchPost(id) {
  const res = await fetch(`${API}/posts/${id}`);
  if (!res.ok) throw new Error('post fetch failed');
  return res.json();
}

async function fetchPosts(seasonId) {
  const url = seasonId ? `${API}/posts?season=${encodeURIComponent(seasonId)}` : `${API}/posts`;
  const r = await fetch(url);
  if (!r.ok) return { posts: [] };
  return r.json();
}

function applyTheme(season) {
  if (!season) return;
  const c = season.brand_colors || {};
  const root = document.documentElement.style;
  if (c.bg)     root.setProperty('--bg',     c.bg);
  if (c.bg)     root.setProperty('--bg-2',   shade(c.bg, -0.35));
  if (c.bg)     root.setProperty('--bg-3',   shade(c.bg,  0.2));
  if (c.accent) root.setProperty('--accent', c.accent);
  if (c.ink)    root.setProperty('--ink',    c.ink);
  if (c.muted)  root.setProperty('--muted',  c.muted);
  if (c.glow)   root.setProperty('--glow',   c.glow);
  if (season.heading_font) root.setProperty('--font-heading', `'${season.heading_font}', Georgia, serif`);
  if (season.body_font)    root.setProperty('--font-body',    `'${season.body_font}', Georgia, serif`);
  if (season.script_font)  root.setProperty('--font-script',  `'${season.script_font}', cursive`);
}

// shade(#hex, amount in [-1, 1]). amount > 0 lightens, < 0 darkens.
function shade(hex, amount) {
  const m = /^#?([a-f0-9]{6})$/i.exec(hex);
  if (!m) return hex;
  const num = parseInt(m[1], 16);
  let r = (num >> 16) & 0xff, g = (num >> 8) & 0xff, b = num & 0xff;
  const adj = amount < 0
    ? (v) => Math.round(v * (1 + amount))
    : (v) => Math.round(v + (255 - v) * amount);
  r = Math.min(255, Math.max(0, adj(r)));
  g = Math.min(255, Math.max(0, adj(g)));
  b = Math.min(255, Math.max(0, adj(b)));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

function renderSeasonBanner(season) {
  if (!season) return;
  const eb = document.getElementById('seasonBannerEyebrow');
  const ti = document.getElementById('seasonBannerTitle');
  const md = document.getElementById('seasonBannerMeta');
  if (eb) eb.textContent = `Season ${season.number || 1}`;
  if (ti) ti.textContent = season.title || '';
  if (md) {
    const status = (season.status || 'active').toLowerCase();
    const label = status === 'active' ? 'Now Sailing'
      : status === 'upcoming' ? 'Coming Soon'
      : 'Archived';
    md.innerHTML = `<span class="dot"></span><span>${escapeHtml(label)}</span><span class="dot"></span>`;
  }
  const seasonRoman = document.getElementById('footerSeason');
  if (seasonRoman) seasonRoman.textContent = roman(season.number || 1);
  if (season.description) {
    const fq = document.getElementById('footerQuote');
    if (fq) fq.textContent = `— ${season.description} —`;
  }
  document.title = `Jack's Blog · Season ${season.number || 1}: ${season.title}`;
}

function renderArticle(post, season) {
  const article = document.createElement('article');
  article.className = 'post';

  const published = post.published ? new Date(post.published) : null;
  const updated   = post.updated   ? new Date(post.updated)   : null;
  const sameDay   = published && updated && published.toDateString() === updated.toDateString();

  const seasonBadge = season
    ? `<span class="post__badge">Season ${season.number || 1} · ${escapeHtml(season.title)}</span>`
    : '';

  let deckBadge = '';
  if (post.deck && season?.decks) {
    const d = season.decks.find((x) => x.key === post.deck);
    if (d) deckBadge = ` <span class="post__badge post__deck">${escapeHtml(d.name)}</span>`;
  }

  article.innerHTML = `
    ${seasonBadge}${deckBadge}
    <h2 class="post__title">${escapeHtml(post.title || '(untitled)')}</h2>
    <p class="post__meta">
      Published ${published ? dateFmt.format(published) : '—'}
      ${updated && !sameDay ? `· Updated ${dateFmt.format(updated)}` : ''}
    </p>
    ${post.summary ? `<p class="post__summary">${escapeHtml(post.summary)}</p>` : ''}
    <div class="post__body">${post.content || ''}</div>
  `;
  return article;
}

function groupByDeck(posts, season) {
  const decks = season?.decks || [];
  if (decks.length === 0) {
    return [{ key: '', name: '', posts }];
  }
  const groups = decks.map((d) => ({ key: d.key, name: d.name, posts: [] }));
  const unassigned = [];
  for (const p of posts) {
    const g = groups.find((x) => x.key === p.deck);
    if (g) g.posts.push(p); else unassigned.push(p);
  }
  if (unassigned.length) groups.push({ key: '_other', name: 'Steerage', posts: unassigned });
  return groups.filter((g) => g.posts.length > 0);
}

function renderDeck(group, season) {
  const section = document.createElement('section');
  section.className = 'deck-section';
  const inner = document.createElement('div');
  inner.className = 'section-inner';

  if (group.name) {
    inner.innerHTML = `
      <div style="text-align:center; margin-bottom: 3rem;">
        <div class="deck-eyebrow">${escapeHtml(group.key === '_other' ? 'Other' : `Deck`)}</div>
        <h2 class="deck-heading">${escapeHtml(group.name)}</h2>
        <p class="deck-subtitle">${group.posts.length} ${group.posts.length === 1 ? 'entry' : 'entries'}</p>
      </div>`;
  }
  for (const post of group.posts) {
    inner.appendChild(renderArticle(post, season));
  }
  section.appendChild(inner);
  return section;
}

async function load() {
  const main = document.getElementById('content');
  if (!main) return;

  const season = await fetchActiveSeason();
  applyTheme(season);
  renderSeasonBanner(season);

  try {
    const list = await fetchPosts(season?.id);
    const summaries = list.posts || [];
    if (summaries.length === 0) {
      main.innerHTML = '<div class="state">the log is empty… for now.</div>';
      return;
    }
    const fulls = await Promise.all(summaries.map((p) => fetchPost(p.id).catch(() => null)));
    const posts = fulls.filter(Boolean).sort((a, b) =>
      (b.published || '').localeCompare(a.published || ''),
    );
    const groups = groupByDeck(posts, season);

    main.innerHTML = '';
    groups.forEach((g) => main.appendChild(renderDeck(g, season)));
  } catch (err) {
    console.error(err);
    main.innerHTML = '<div class="state">the wireless is silent…</div>';
  }
}

document.addEventListener('DOMContentLoaded', load);
