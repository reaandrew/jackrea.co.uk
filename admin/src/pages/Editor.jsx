import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import { createPost, updatePost, getPost, uploadMedia } from '../api';

export default function Editor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [summary, setSummary] = useState('');
  const [status, setStatus] = useState('published');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!!id);
  const fileRef = useRef(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Image.configure({ inline: false, allowBase64: false }),
      Link.configure({ openOnClick: false }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'tiptap prose max-w-none p-4 min-h-96',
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
    const url = await uploadMedia(file);
    if (url && editor) editor.chain().focus().setImage({ src: url }).run();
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
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-slate-500">Loading…</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Post title"
          className="flex-1 text-xl font-semibold border-b border-slate-300 bg-transparent py-1.5 focus:outline-none focus:border-slate-700"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="border border-slate-300 rounded px-2 py-1.5 text-sm bg-white"
        >
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <button
          onClick={save}
          disabled={busy}
          className="bg-slate-900 text-white px-4 py-1.5 rounded text-sm font-medium disabled:opacity-50"
        >
          {busy ? 'Saving…' : id ? 'Save' : 'Create'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="Slug (optional)"
          className="border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
        />
        <input
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Summary (optional)"
          className="border border-slate-300 rounded px-3 py-1.5 text-sm bg-white"
        />
      </div>

      <Toolbar editor={editor} onImage={() => fileRef.current?.click()} />

      <div className="bg-white rounded-lg shadow border border-slate-200">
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

function Btn({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-2 py-1 text-sm rounded ${active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-200'}`}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor, onImage }) {
  if (!editor) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-wrap gap-1">
      <Btn active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>B</Btn>
      <Btn active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>I</Btn>
      <Btn active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}>S</Btn>
      <span className="w-px bg-slate-200 mx-1" />
      <Btn active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H2</Btn>
      <Btn active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>H3</Btn>
      <Btn active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>• List</Btn>
      <Btn active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1. List</Btn>
      <Btn active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}>“ Quote</Btn>
      <Btn active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>{'</>'}</Btn>
      <span className="w-px bg-slate-200 mx-1" />
      <Btn onClick={() => {
        const url = prompt('Link URL');
        if (url) editor.chain().focus().setLink({ href: url }).run();
      }}>Link</Btn>
      <Btn onClick={onImage}>Image</Btn>
    </div>
  );
}
