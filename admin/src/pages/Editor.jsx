import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import LinkExt from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { common, createLowlight } from 'lowlight';
import { createPost, updatePost, getPost, uploadMedia } from '../api';
import { Icon } from '../components/Icon.jsx';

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
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [loading, setLoading] = useState(!!id);
  const fileRef = useRef(null);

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
      if (id) {
        await updatePost(id, { title, content, summary, status, slug });
      } else {
        const { id: newId } = await createPost({ title, content, summary, status, slug });
        navigate(`/posts/${newId}`, { replace: true });
      }
      setSavedAt(new Date());
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="glass rounded-2xl p-12 text-center text-slate-400">Loading…</div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition"
        >
          <Icon name="back" />
          All posts
        </Link>
        <div className="flex items-center gap-2">
          {savedAt && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px] shadow-emerald-400" />
              Saved {fmt.format(savedAt)}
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
            className="inline-flex items-center gap-1.5 bg-gradient-to-r from-violet-500 to-cyan-400 hover:from-violet-400 hover:to-cyan-300 text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 transition shadow-lg shadow-violet-500/30"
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
          className="block w-full text-3xl font-semibold text-white placeholder-slate-500 px-6 pt-6 pb-3 border-0 focus:outline-none bg-transparent tracking-tight"
        />
        <div className="px-6 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-white/5">
          <Field label="Slug" placeholder="auto from title" value={slug} onChange={setSlug} />
          <Field label="Summary" placeholder="Short description" value={summary} onChange={setSummary} />
        </div>
        <Toolbar editor={editor} onImage={() => fileRef.current?.click()} />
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
    </div>
  );
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <label className="block">
      <span className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="input-dark w-full rounded-md px-2.5 py-1.5 text-sm"
      />
    </label>
  );
}

function Toolbar({ editor, onImage }) {
  if (!editor) return null;
  return (
    <div className="sticky top-0 z-10 bg-night-200/80 backdrop-blur-md border-b border-white/5 px-3 py-2 flex flex-wrap items-center gap-1">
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
        <Btn
          active={editor.isActive('link')}
          onClick={() => {
            const prev = editor.getAttributes('link').href || '';
            const url = prompt('Link URL', prev);
            if (url === null) return;
            if (url === '') {
              editor.chain().focus().unsetLink().run();
            } else {
              editor.chain().focus().setLink({ href: url }).run();
            }
          }}
          title="Link"
        ><Icon name="link" /></Btn>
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
  return <span className="w-px self-stretch bg-white/10 mx-1" />;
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
          ? 'bg-gradient-to-r from-violet-500/30 to-cyan-400/20 text-white border border-violet-400/40'
          : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
      }`}
    >
      {children}
    </button>
  );
}
