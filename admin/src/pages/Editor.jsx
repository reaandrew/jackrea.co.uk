import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import LinkExt from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { common, createLowlight } from 'lowlight';
import { createPost, updatePost, getPost, uploadMedia, listSeasons } from '../api';
import { Icon } from '../components/Icon.jsx';
import { PromptDialog } from '../components/Modal.jsx';

const lowlight = createLowlight(common);

const fmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function Editor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [summary, setSummary] = useState('');
  const [status, setStatus] = useState('published');
  const [seasonId, setSeasonId] = useState('');
  const [deck, setDeck] = useState('');
  const [seasons, setSeasons] = useState([]);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [loading, setLoading] = useState(!!id);
  const [linkPrompt, setLinkPrompt] = useState({ open: false, value: '' });
  const fileRef = useRef(null);

  useEffect(() => {
    listSeasons().then((r) => {
      const all = r.seasons || [];
      setSeasons(all);
      // For new posts, default to the active season
      if (!id && !seasonId) {
        const act = all.find((s) => s.status === 'active');
        if (act) setSeasonId(act.id);
      }
    }).catch(() => {});
  }, [id]);

  const currentSeason = seasons.find((s) => s.id === seasonId);
  const decks = currentSeason?.decks || [];

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      CodeBlockLowlight.configure({ lowlight }),
      Image.configure({ inline: false, allowBase64: false }),
      LinkExt.configure({ openOnClick: false, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } }),
      Placeholder.configure({ placeholder: 'Tell the story…' }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'tiptap prose prose-invert max-w-none px-6 py-6',
      },
    },
  });

  useEffect(() => {
    if (!id || !editor) return;
    (async () => {
      try {
        const p = await getPost(id);
        setTitle(p.title || '');
        setSlug(p.slug || '');
        setSummary(p.summary || '');
        setStatus(p.status || 'published');
        setSeasonId(p.season_id || '');
        setDeck(p.deck || '');
        editor.commands.setContent(p.content || '', false);
      } finally {
        setLoading(false);
      }
    })();
  }, [id, editor]);

  async function handleImage(file) {
    if (!editor) return;
    const url = await uploadMedia(file);
    if (url) editor.chain().focus().setImage({ src: url }).run();
  }

  async function save() {
    if (!editor) return;
    setBusy(true);
    try {
      const content = editor.getHTML();
      const payload = { title, content, summary, status, slug, season_id: seasonId, deck };
      if (id) {
        await updatePost(id, payload);
      } else {
        const { id: newId } = await createPost(payload);
        navigate(`/posts/${newId}`, { replace: true });
      }
      setSavedAt(new Date());
    } finally {
      setBusy(false);
    }
  }

  function openLinkPrompt() {
    if (!editor) return;
    const current = editor.getAttributes('link').href || '';
    setLinkPrompt({ open: true, value: current });
  }

  function applyLink(url) {
    if (!editor) return;
    setLinkPrompt({ open: false, value: '' });
    if (url === '') {
      editor.chain().focus().unsetLink().run();
    } else {
      editor.chain().focus().setLink({ href: url }).run();
    }
  }

  if (loading) {
    return (
      <div className="glass rounded-2xl p-12 text-center text-emerald-200/40 font-mono text-sm">
        [ loading… ]
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-emerald-200/60 hover:text-toxic-300 transition"
        >
          <Icon name="back" />
          All posts
        </Link>
        <div className="flex items-center gap-2">
          {savedAt && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-toxic-300 font-mono">
              <span className="h-1.5 w-1.5 rounded-full bg-toxic-400 shadow-[0_0_8px] shadow-toxic-400" />
              saved {fmt.format(savedAt)}
            </span>
          )}
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-dark rounded-lg px-2.5 py-2 text-sm"
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <button
            onClick={save}
            disabled={busy}
            className="inline-flex items-center gap-1.5 bg-toxic-500 hover:bg-toxic-400 text-pitch-900 rounded-lg px-4 py-2 text-sm font-bold uppercase tracking-wider disabled:opacity-50 transition shadow-lg shadow-toxic-500/40"
          >
            <Icon name="save" />
            <span className="hidden sm:inline">{busy ? 'Saving…' : id ? 'Save' : 'Create'}</span>
          </button>
        </div>
      </div>

      <div className="glass rounded-2xl overflow-hidden">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Post title"
          className="block w-full text-3xl font-semibold text-white placeholder-emerald-200/20 px-6 pt-6 pb-3 border-0 focus:outline-none bg-transparent tracking-tight"
        />
        <div className="px-6 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-toxic-500/10">
          <Field label="Slug" placeholder="auto from title" value={slug} onChange={setSlug} />
          <Field label="Summary" placeholder="Short description" value={summary} onChange={setSummary} />
        </div>
        <div className="px-6 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-toxic-500/10">
          <label className="block">
            <span className="block text-[10px] uppercase tracking-widest text-toxic-500/70 mb-1 font-bold">Season</span>
            <select
              value={seasonId}
              onChange={(e) => { setSeasonId(e.target.value); setDeck(''); }}
              className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm"
            >
              <option value="">— Unassigned —</option>
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>S{s.number} · {s.title}{s.status === 'active' ? ' ★' : ''}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-[10px] uppercase tracking-widest text-toxic-500/70 mb-1 font-bold">Deck</span>
            <select
              value={deck}
              onChange={(e) => setDeck(e.target.value)}
              disabled={decks.length === 0}
              className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm disabled:opacity-50"
            >
              <option value="">{decks.length === 0 ? '— Pick a season with decks —' : '— None —'}</option>
              {decks.map((d) => (
                <option key={d.key} value={d.key}>{d.name}</option>
              ))}
            </select>
          </label>
        </div>
        <Toolbar editor={editor} onImage={() => fileRef.current?.click()} onLink={openLinkPrompt} />
        <EditorContent editor={editor} />
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImage(f);
          e.target.value = '';
        }}
      />

      <PromptDialog
        open={linkPrompt.open}
        title={linkPrompt.value ? 'Edit link' : 'Insert link'}
        label="URL"
        placeholder="https://…"
        defaultValue={linkPrompt.value}
        confirmLabel={linkPrompt.value ? 'Update' : 'Insert'}
        onSubmit={applyLink}
        onCancel={() => setLinkPrompt({ open: false, value: '' })}
      />
    </div>
  );
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <label className="block">
      <span className="block text-[10px] uppercase tracking-widest text-toxic-500/70 mb-1 font-bold">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm"
      />
    </label>
  );
}

function Toolbar({ editor, onImage, onLink }) {
  if (!editor) return null;
  return (
    <div className="sticky top-0 z-10 bg-pitch-900/85 backdrop-blur-md border-b border-toxic-500/15 px-3 py-2 flex flex-wrap items-center gap-1">
      <Group>
        <Btn active={editor.isActive('bold')}    onClick={() => editor.chain().focus().toggleBold().run()}    title="Bold"><Icon name="bold" /></Btn>
        <Btn active={editor.isActive('italic')}  onClick={() => editor.chain().focus().toggleItalic().run()}  title="Italic"><Icon name="italic" /></Btn>
        <Btn active={editor.isActive('strike')}  onClick={() => editor.chain().focus().toggleStrike().run()}  title="Strikethrough"><Icon name="strike" /></Btn>
        <Btn active={editor.isActive('code')}    onClick={() => editor.chain().focus().toggleCode().run()}    title="Inline code"><Icon name="code" /></Btn>
      </Group>

      <Sep />

      <Group>
        <Btn active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Heading 2"><Icon name="h2" /></Btn>
        <Btn active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} title="Heading 3"><Icon name="h3" /></Btn>
        <Btn active={editor.isActive('paragraph')}             onClick={() => editor.chain().focus().setParagraph().run()}             title="Paragraph"><Icon name="paragraph" /></Btn>
      </Group>

      <Sep />

      <Group>
        <Btn active={editor.isActive('bulletList')}  onClick={() => editor.chain().focus().toggleBulletList().run()}  title="Bullet list"><Icon name="bullet" /></Btn>
        <Btn active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Numbered list"><Icon name="numbered" /></Btn>
        <Btn active={editor.isActive('blockquote')}  onClick={() => editor.chain().focus().toggleBlockquote().run()}  title="Quote"><Icon name="quote" /></Btn>
        <Btn active={editor.isActive('codeBlock')}   onClick={() => editor.chain().focus().toggleCodeBlock().run()}   title="Code block"><Icon name="codeBlock" /></Btn>
      </Group>

      <Sep />

      <Group>
        <Btn active={editor.isActive('link')} onClick={onLink} title="Link"><Icon name="link" /></Btn>
        <Btn onClick={onImage} title="Insert image"><Icon name="image" /></Btn>
      </Group>

      <span className="flex-1" />

      <Group>
        <Btn onClick={() => editor.chain().focus().undo().run()} title="Undo"><Icon name="undo" /></Btn>
        <Btn onClick={() => editor.chain().focus().redo().run()} title="Redo"><Icon name="redo" /></Btn>
      </Group>
    </div>
  );
}

function Group({ children }) {
  return <div className="flex items-center gap-0.5">{children}</div>;
}

function Sep() {
  return <span className="w-px self-stretch bg-toxic-500/15 mx-1" />;
}

function Btn({ active, onClick, children, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`inline-flex items-center justify-center min-w-10 h-10 px-2.5 rounded-lg transition ${
        active
          ? 'bg-toxic-500/20 text-toxic-300 border border-toxic-500/50 text-glow'
          : 'text-emerald-200/70 hover:bg-toxic-500/10 hover:text-toxic-300 border border-transparent'
      }`}
    >
      {children}
    </button>
  );
}
