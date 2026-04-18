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
      StarterKit.configure({
        codeBlock: false,
      }),
      CodeBlockLowlight.configure({ lowlight }),
      Image.configure({ inline: false, allowBase64: false }),
      LinkExt.configure({ openOnClick: false, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } }),
      Placeholder.configure({
        placeholder: 'Tell the story…',
      }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'tiptap prose prose-slate max-w-none px-6 py-5',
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
      <div className="bg-white rounded-xl ring-1 ring-ink-200 p-12 text-center text-ink-400">
        Loading…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link to="/" className="text-sm text-ink-500 hover:text-ink-800 inline-flex items-center gap-1">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          All posts
        </Link>
        <div className="flex items-center gap-3">
          {savedAt && <span className="text-xs text-emerald-700">Saved {fmt.format(savedAt)}</span>}
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="bg-white border border-ink-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <button
            onClick={save}
            disabled={busy}
            className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-4 py-1.5 text-sm font-medium disabled:opacity-50 transition"
          >
            {busy ? 'Saving…' : id ? 'Save' : 'Create'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl ring-1 ring-ink-200 overflow-hidden">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Post title"
          className="block w-full text-3xl font-semibold text-ink-900 placeholder-ink-300 px-6 pt-6 pb-2 border-0 focus:outline-none bg-transparent"
        />
        <div className="px-6 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-ink-100">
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
      <span className="block text-xs uppercase tracking-wide text-ink-500 mb-1">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-ink-50 border border-ink-200 rounded-md px-2.5 py-1.5 text-sm text-ink-900 placeholder-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
      />
    </label>
  );
}

function Toolbar({ editor, onImage }) {
  if (!editor) return null;
  return (
    <div className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-ink-100 px-3 py-2 flex flex-wrap items-center gap-1">
      <Group>
        <Btn active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} title="Bold">
          <span className="font-bold">B</span>
        </Btn>
        <Btn active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} title="Italic">
          <span className="italic">I</span>
        </Btn>
        <Btn active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} title="Strikethrough">
          <span className="line-through">S</span>
        </Btn>
        <Btn active={editor.isActive('code')} onClick={() => editor.chain().focus().toggleCode().run()} title="Inline code">
          {'</>'}
        </Btn>
      </Group>

      <Sep />

      <Group>
        <Btn active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Heading 2">
          H2
        </Btn>
        <Btn active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} title="Heading 3">
          H3
        </Btn>
        <Btn active={editor.isActive('paragraph')} onClick={() => editor.chain().focus().setParagraph().run()} title="Paragraph">
          ¶
        </Btn>
      </Group>

      <Sep />

      <Group>
        <Btn active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Bullet list">
          •
        </Btn>
        <Btn active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Numbered list">
          1.
        </Btn>
        <Btn active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Quote">
          "
        </Btn>
        <Btn active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()} title="Code block">
          {'{ }'}
        </Btn>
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
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 1 0-7.07-7.07l-1.5 1.5M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 1 0 7.07 7.07l1.5-1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Btn>
        <Btn onClick={onImage} title="Insert image">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Btn>
      </Group>

      <span className="flex-1" />

      <Group>
        <Btn onClick={() => editor.chain().focus().undo().run()} title="Undo">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 10h13a4 4 0 0 1 0 8h-3M3 10l4-4M3 10l4 4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Btn>
        <Btn onClick={() => editor.chain().focus().redo().run()} title="Redo">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10H8a4 4 0 0 0 0 8h3M21 10l-4-4M21 10l-4 4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Btn>
      </Group>
    </div>
  );
}

function Group({ children }) {
  return <div className="flex items-center gap-0.5">{children}</div>;
}

function Sep() {
  return <span className="w-px self-stretch bg-ink-200 mx-1" />;
}

function Btn({ active, onClick, children, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-flex items-center justify-center min-w-8 h-8 px-2 text-sm rounded transition ${
        active
          ? 'bg-ink-900 text-white'
          : 'text-ink-700 hover:bg-ink-100'
      }`}
    >
      {children}
    </button>
  );
}
