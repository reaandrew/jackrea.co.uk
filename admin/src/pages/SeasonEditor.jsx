import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createSeason, updateSeason, getSeason, listSeasons } from '../api';
import { Icon } from '../components/Icon.jsx';

const fmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

const STATUSES = [
  { value: 'active', label: 'Active (live)' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'archived', label: 'Archived' },
];

const blank = {
  number: 1,
  title: '',
  slug: '',
  status: 'upcoming',
  description: '',
  hero_image: '',
  heading_font: 'Playfair Display',
  body_font: 'Libre Baskerville',
  script_font: 'Pinyon Script',
  brand_colors: { bg: '#0b1f3a', accent: '#c9a44c', ink: '#f5f1e6', glow: '#9ec5ff', muted: '#6b7a8f' },
  decks: [],
  launch_date: '',
  prompt: '',
  prompt_notes: '',
  prompt_history: [],
};

export default function SeasonEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [s, setS] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!!id);
  const [saved, setSaved] = useState(null);
  const [showPromptHistory, setShowPromptHistory] = useState(false);
  const [allSeasons, setAllSeasons] = useState([]);

  useEffect(() => {
    listSeasons().then((r) => setAllSeasons(r.seasons || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const data = await getSeason(id);
        setS({ ...blank, ...data, brand_colors: { ...blank.brand_colors, ...(data.brand_colors || {}) } });
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  function patch(p) { setS((cur) => ({ ...cur, ...p })); }
  function patchColors(p) { setS((cur) => ({ ...cur, brand_colors: { ...cur.brand_colors, ...p } })); }

  function addDeck() {
    setS((cur) => ({ ...cur, decks: [...(cur.decks || []), { key: '', name: '' }] }));
  }
  function updateDeck(i, p) {
    setS((cur) => {
      const decks = [...(cur.decks || [])];
      decks[i] = { ...decks[i], ...p };
      return { ...cur, decks };
    });
  }
  function removeDeck(i) {
    setS((cur) => ({ ...cur, decks: cur.decks.filter((_, idx) => idx !== i) }));
  }

  function duplicatePrompt(srcId) {
    const src = allSeasons.find((x) => x.id === srcId);
    if (!src) return;
    patch({ prompt: src.prompt || '', prompt_notes: src.prompt_notes || '' });
  }

  async function save() {
    setBusy(true);
    try {
      const payload = {
        number: Number(s.number) || 1,
        title: s.title,
        slug: s.slug,
        status: s.status,
        description: s.description,
        hero_image: s.hero_image,
        heading_font: s.heading_font,
        body_font: s.body_font,
        script_font: s.script_font,
        brand_colors: s.brand_colors,
        decks: (s.decks || []).filter((d) => d.key && d.name),
        launch_date: s.launch_date,
        prompt: s.prompt,
        prompt_notes: s.prompt_notes,
      };
      if (id) {
        const updated = await updateSeason(id, payload);
        setS({ ...blank, ...updated, brand_colors: { ...blank.brand_colors, ...(updated.brand_colors || {}) } });
      } else {
        const created = await createSeason(payload);
        navigate(`/seasons/${created.id}`, { replace: true });
      }
      setSaved(new Date());
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="glass rounded-2xl p-12 text-center text-emerald-200/40 font-mono text-sm">[ loading… ]</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link to="/seasons" className="inline-flex items-center gap-1.5 text-sm text-emerald-200/60 hover:text-toxic-300 transition">
          <Icon name="back" /> All seasons
        </Link>
        <div className="flex items-center gap-2">
          {saved && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-toxic-300 font-mono">
              <span className="h-1.5 w-1.5 rounded-full bg-toxic-400 shadow-[0_0_8px] shadow-toxic-400" />
              saved {fmt.format(saved)}
            </span>
          )}
          <button
            onClick={save}
            disabled={busy || !s.title}
            className="inline-flex items-center gap-1.5 bg-toxic-500 hover:bg-toxic-400 text-pitch-900 rounded-lg px-4 py-2 text-sm font-bold uppercase tracking-wider disabled:opacity-50 transition shadow-lg shadow-toxic-500/40"
          >
            <Icon name="save" />
            <span>{busy ? 'Saving…' : id ? 'Save' : 'Create'}</span>
          </button>
        </div>
      </div>

      <Card title="Identity">
        <Grid cols={3}>
          <Field label="Season number">
            <input type="number" min={1} value={s.number} onChange={(e) => patch({ number: e.target.value })} className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm" />
          </Field>
          <Field label="Status">
            <select value={s.status} onChange={(e) => patch({ status: e.target.value })} className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm">
              {STATUSES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          <Field label="Launch date">
            <input type="date" value={s.launch_date?.slice(0, 10) || ''} onChange={(e) => patch({ launch_date: e.target.value })} className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm" />
          </Field>
        </Grid>
        <Grid cols={2} className="mt-3">
          <Field label="Title" wide>
            <input value={s.title} onChange={(e) => patch({ title: e.target.value })} placeholder="e.g. Titanic" className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm" />
          </Field>
          <Field label="Slug">
            <input value={s.slug} onChange={(e) => patch({ slug: e.target.value })} placeholder="auto from title" className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm" />
          </Field>
        </Grid>
        <Field label="Theme description" className="mt-3">
          <textarea value={s.description} onChange={(e) => patch({ description: e.target.value })} rows={3} className="input-dark w-full rounded-md px-2.5 py-2 text-sm" placeholder="Short pitch the public sees on the season hub" />
        </Field>
      </Card>

      <Card title="Visual identity">
        <Grid cols={3}>
          <Field label="Hero image URL" wide>
            <input value={s.hero_image} onChange={(e) => patch({ hero_image: e.target.value })} placeholder="https://…" className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm" />
          </Field>
        </Grid>
        <Grid cols={3} className="mt-3">
          <Field label="Heading font"><input value={s.heading_font} onChange={(e) => patch({ heading_font: e.target.value })} className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm" /></Field>
          <Field label="Body font"><input value={s.body_font} onChange={(e) => patch({ body_font: e.target.value })} className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm" /></Field>
          <Field label="Script font"><input value={s.script_font} onChange={(e) => patch({ script_font: e.target.value })} className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm" /></Field>
        </Grid>
        <Grid cols={5} className="mt-3">
          {['bg', 'accent', 'ink', 'glow', 'muted'].map((k) => (
            <Field key={k} label={k}>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={s.brand_colors[k] || '#000000'}
                  onChange={(e) => patchColors({ [k]: e.target.value })}
                  className="h-9 w-12 rounded border border-toxic-500/20 bg-transparent cursor-pointer"
                />
                <input
                  value={s.brand_colors[k] || ''}
                  onChange={(e) => patchColors({ [k]: e.target.value })}
                  className="input-dark flex-1 rounded-md px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </Field>
          ))}
        </Grid>
      </Card>

      <Card title="Decks (categories)" subtitle="Optional named groups for posts within this season — e.g. First Class, Second Class, Third Class">
        <div className="space-y-2">
          {(s.decks || []).map((d, i) => (
            <div key={i} className="flex items-center gap-2">
              <input value={d.key} onChange={(e) => updateDeck(i, { key: e.target.value })} placeholder="key (e.g. first)" className="input-dark w-32 rounded-md px-2.5 py-1.5 text-sm font-mono" />
              <input value={d.name} onChange={(e) => updateDeck(i, { name: e.target.value })} placeholder="Display name" className="input-dark flex-1 rounded-md px-2.5 py-1.5 text-sm" />
              <button onClick={() => removeDeck(i)} aria-label="Remove" className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/15 border border-rose-500/30">
                <Icon name="trash" className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button onClick={addDeck} className="inline-flex items-center gap-1.5 mt-1 text-xs text-toxic-300 hover:text-toxic-200 px-2 py-1 rounded">
            <Icon name="plus" /> Add deck
          </button>
        </div>
      </Card>

      <Card
        title="Creative prompt"
        subtitle="The exact long-form AI / design prompt used to generate this season. Saved to history each time the prompt text changes."
        right={
          <div className="flex items-center gap-2">
            {allSeasons.length > 0 && (
              <select
                onChange={(e) => { if (e.target.value) duplicatePrompt(e.target.value); e.target.value = ''; }}
                defaultValue=""
                className="input-dark rounded-md px-2.5 py-1.5 text-xs"
              >
                <option value="">Duplicate from…</option>
                {allSeasons.filter((x) => x.id !== id && x.prompt).map((x) => (
                  <option key={x.id} value={x.id}>S{x.number} — {x.title}</option>
                ))}
              </select>
            )}
            {(s.prompt_history?.length || 0) > 0 && (
              <button
                onClick={() => setShowPromptHistory((v) => !v)}
                className="text-xs text-toxic-300 hover:text-toxic-200 px-2 py-1 rounded border border-toxic-500/30"
              >
                {showPromptHistory ? 'Hide' : 'Show'} history ({s.prompt_history.length})
              </button>
            )}
          </div>
        }
      >
        <Field label="Prompt">
          <textarea
            value={s.prompt}
            onChange={(e) => patch({ prompt: e.target.value })}
            rows={12}
            className="input-dark w-full rounded-md px-2.5 py-2 text-sm font-mono leading-relaxed"
            placeholder="Paste the full design / AI prompt that generated this season's direction"
          />
        </Field>
        <Field label="Prompt notes" className="mt-3">
          <textarea
            value={s.prompt_notes}
            onChange={(e) => patch({ prompt_notes: e.target.value })}
            rows={4}
            className="input-dark w-full rounded-md px-2.5 py-2 text-sm"
            placeholder="Internal notes, revisions, or rationale"
          />
        </Field>

        {showPromptHistory && (
          <div className="mt-4 space-y-3 max-h-[28rem] overflow-y-auto pr-1">
            {[...(s.prompt_history || [])].reverse().map((v, i) => (
              <div key={i} className="rounded-lg border border-toxic-500/15 bg-pitch-900/50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-widest text-toxic-400 font-mono">
                    v{(s.prompt_history.length - i)} · {fmt.format(new Date(v.saved))}
                  </span>
                  <button
                    onClick={() => patch({ prompt: v.prompt, prompt_notes: v.notes || '' })}
                    className="text-[10px] uppercase tracking-widest text-toxic-300 hover:text-toxic-200"
                  >
                    Restore
                  </button>
                </div>
                <pre className="mt-2 text-xs whitespace-pre-wrap text-emerald-100/80 font-mono">{v.prompt}</pre>
                {v.notes && <p className="mt-2 text-xs text-emerald-200/60 italic">{v.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Card({ title, subtitle, right, children }) {
  return (
    <section className="glass rounded-2xl p-5 sm:p-6">
      <header className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm uppercase tracking-widest text-toxic-300 font-bold text-glow">{title}</h2>
          {subtitle && <p className="text-xs text-emerald-200/60 mt-1 max-w-xl">{subtitle}</p>}
        </div>
        {right}
      </header>
      {children}
    </section>
  );
}

function Grid({ cols = 2, className = '', children }) {
  const cls = { 2: 'grid-cols-1 sm:grid-cols-2', 3: 'grid-cols-1 sm:grid-cols-3', 5: 'grid-cols-2 sm:grid-cols-5' }[cols] || 'grid-cols-1';
  return <div className={`grid ${cls} gap-3 ${className}`}>{children}</div>;
}

function Field({ label, children, className = '', wide }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''} ${className}`}>
      <span className="block text-[10px] uppercase tracking-widest text-toxic-500/70 mb-1 font-bold">{label}</span>
      {children}
    </label>
  );
}
