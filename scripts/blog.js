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

function splitChars(el, baseDelayMs = 250, perCharMs = 70) {
  if (!el) return;
  const text = el.textContent;
  el.textContent = '';
  let i = 0;
  for (const ch of text) {
    const sp = document.createElement('span');
    sp.className = ch === ' ' ? 'ch space' : 'ch';
    sp.innerHTML = ch === ' ' ? '&nbsp;' : ch;
    sp.style.animationDelay = (baseDelayMs + i * perCharMs) + 'ms';
    el.appendChild(sp);
    i++;
  }
}

function renderSeasonBanner(season) {
  if (!season) return;
  const eb = document.getElementById('seasonBannerEyebrow');
  const ti = document.getElementById('seasonBannerTitle');
  const md = document.getElementById('seasonBannerMeta');
  if (eb) eb.textContent = `Season ${season.number || 1}`;
  if (ti) {
    ti.textContent = season.title || '';
    splitChars(ti);
  }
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

const FILIGREE_SVG = `<svg class="filigree" viewBox="0 0 120 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <line x1="0"  y1="8" x2="44" y2="8" stroke="currentColor" stroke-width="0.6" />
  <line x1="76" y1="8" x2="120" y2="8" stroke="currentColor" stroke-width="0.6" />
  <circle cx="60" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="0.8" />
  <circle cx="50" cy="8" r="1" fill="currentColor" />
  <circle cx="70" cy="8" r="1" fill="currentColor" />
</svg>`;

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
    if (d) deckBadge = `<span class="post__badge post__deck">${escapeHtml(d.name)}</span>`;
  }

  const sealLabel = season ? `S${season.number || 1}` : '·';

  article.innerHTML = `
    <span class="post__seal" title="Season ${season?.number || ''}">${escapeHtml(sealLabel)}</span>
    <div class="post__badges">${seasonBadge}${deckBadge}</div>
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
  const visible = groups.filter((g) => g.posts.length > 0);
  // Posts within each group already arrive sorted newest-first. Now sort
  // the decks themselves so the deck containing the most recent post is
  // first on the page — newest content always appears at the top.
  visible.sort((a, b) => (b.posts[0]?.published || '').localeCompare(a.posts[0]?.published || ''));
  return visible;
}

function renderDeck(group, season) {
  const section = document.createElement('section');
  section.className = 'deck-section';
  const inner = document.createElement('div');
  inner.className = 'section-inner';

  if (group.name) {
    const header = document.createElement('header');
    header.className = 'deck-header';
    header.innerHTML = `
      <div class="deck-eyebrow">${escapeHtml(group.key === '_other' ? 'Other' : 'Deck')}</div>
      <h2 class="deck-heading">${escapeHtml(group.name)}</h2>
      <p class="deck-subtitle">${group.posts.length} ${group.posts.length === 1 ? 'entry' : 'entries'}</p>
      ${FILIGREE_SVG}
    `;
    inner.appendChild(header);
  }
  for (const post of group.posts) {
    inner.appendChild(renderArticle(post, season));
  }
  section.appendChild(inner);
  return section;
}

/* -------------------------------------------------------------
   True per-layer parallax driven by `data-parallax-y` (a number).
   One scroll listener, one rAF per frame. We only update layers
   that are within the visible window.
   ------------------------------------------------------------- */
function bindParallax() {
  const layers = Array.from(document.querySelectorAll('[data-parallax-y]'));
  if (!layers.length) return;

  // Cache the parallax factor + the offset top of each layer's section.
  const items = layers.map((el) => {
    const factor = parseFloat(el.dataset.parallaxY) || 0;
    return { el, factor, section: el.closest('.hero, .iceberg') || el.parentElement };
  });

  let scheduled = false;
  let lastY = -1;

  function update() {
    scheduled = false;
    const y = window.scrollY;
    if (y === lastY) return;
    lastY = y;

    const vh = window.innerHeight;

    for (const { el, factor, section } of items) {
      const r = section.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue; // off-screen, skip
      // Use the section's relative scroll position so the parallax "resets"
      // at the top of each section.
      const rel = -r.top;
      el.style.transform = `translate3d(0, ${rel * factor * -0.35}px, 0)`;
    }
  }

  window.addEventListener('scroll', () => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });

  update();
}

/* Pause animations in any .hero / .iceberg section that isn't on-screen */
function bindVisibilityPause() {
  if (!('IntersectionObserver' in window)) return;
  const targets = document.querySelectorAll('.hero, .iceberg');
  if (!targets.length) return;

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      e.target.classList.toggle('is-visible', e.isIntersecting);
    }
  }, { threshold: 0 });

  targets.forEach((t) => io.observe(t));
}

/* Reveal posts / deck headers / iceberg caption as they scroll into view */
function bindRevealObserver() {
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('is-seen');
        io.unobserve(e.target);
      }
    }
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });

  const watch = () => {
    document.querySelectorAll('.post:not(.is-seen), .deck-header:not(.is-seen)').forEach((n) => io.observe(n));
    const ice = document.getElementById('iceberg');
    if (ice && !ice.classList.contains('is-seen')) io.observe(ice);
  };
  watch();
  setTimeout(watch, 200);
  setTimeout(watch, 1200);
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
    bindRevealObserver();
  } catch (err) {
    console.error(err);
    main.innerHTML = '<div class="state">the wireless is silent…</div>';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  bindVisibilityPause();
  bindParallax();
  bindRevealObserver();
  load();
});
