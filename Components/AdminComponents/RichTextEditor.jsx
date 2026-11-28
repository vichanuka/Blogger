'use client'
import { useEffect, useRef } from 'react';
import { useEditor, useEditorState, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';

// Only these link targets are accepted from the toolbar. The server-side sanitizer
// enforces the same rule again, so this is for a friendlier editing experience.
const isAllowedLink = (url) => /^(https?:\/\/|mailto:)/i.test(url);
// Inline images must be https (matches the sanitizer's allowedSchemesByTag for <img>).
const isAllowedImage = (url) => /^https:\/\//i.test(url);

/**
 * Posts written before the rich-text editor are plain text, where paragraphs are
 * separated by blank lines. Turn that into HTML paragraphs so the layout survives
 * (HTML ignores plain newlines). Content that already contains HTML is left as-is.
 */
function toEditorHtml(value) {
  const text = `${value ?? ''}`;
  const looksLikeHtml = /<\/?(p|br|h[1-6]|ul|ol|li|strong|b|em|i|u|s|a|img|blockquote|pre|code|div|span|hr)\b[^>]*>/i.test(text);
  if (!text.trim() || looksLikeHtml) return text;
  const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => `<p>${escape(para).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

const ToolbarButton =({ onClick, active = false, disabled = false, label, children }) => (
  <button
    // type="button" matters: inside a <form>, a plain <button> would submit it.
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    aria-pressed={active}
    title={label}
    className={`min-w-8 h-8 px-2 text-sm border border-transparent hover:border-black disabled:opacity-40 disabled:hover:border-transparent cursor-pointer ${active ? 'bg-black text-white' : 'bg-white text-black'}`}
  >
    {children}
  </button>
);

// Toolbar state before the editor's first transaction (see the comment above the placeholder).
const INITIAL_TOOLBAR_STATE = {
  h2: false, h3: false, bold: false, italic: false, underline: false, bulletList: false,
  orderedList: false, blockquote: false, link: false, canUndo: false, canRedo: false,
};

const Divider = () => <span className='w-px h-6 bg-gray-300 mx-1' aria-hidden='true' />;

/**
 * WYSIWYG editor for blog content.
 *   value     initial HTML (read once when the editor is created)
 *   onChange  called with the new HTML on every edit
 */
const RichTextEditor = ({ value = '', onChange }) => {
  // Keep the latest onChange without recreating the editor when the parent re-renders.
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
          protocols: ['http', 'https', 'mailto'],
          isAllowedUri: (url) => isAllowedLink(url),
          HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
        },
      }),
      Image.configure({ inline: false, allowBase64: false }),
    ],
    content: toEditorHtml(value),
    // Required with Next.js server rendering, otherwise React reports a hydration mismatch.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        // "blog-content" applies the same styles as the public blog page, so what you see is what readers get.
        class: 'blog-content min-h-[300px] focus:outline-none',
        'aria-label': 'Blog content',
      },
    },
    onUpdate: ({ editor }) => {
      onChangeRef.current?.(editor.isEmpty ? '' : editor.getHTML());
    },
  });

  // In TipTap v3 the component doesn't re-render on every keystroke; subscribe only to
  // the toolbar state we display.
  const state = useEditorState({
    editor,
    selector: ({ editor }) => editor ? {
      h2: editor.isActive('heading', { level: 2 }),
      h3: editor.isActive('heading', { level: 3 }),
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      blockquote: editor.isActive('blockquote'),
      link: editor.isActive('link'),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    } : null,
  });

  // Wait for the editor only, not for the toolbar state: useEditorState recalculates on the
  // editor's next transaction, and if the editor was created before it started listening there
  // isn't one until the user clicks or types, which they can't do while a placeholder is shown.
  // So the toolbar starts from the defaults below and catches up on the first interaction.
  if (!editor) {
    return <div className='border w-full sm:w-[700px] mt-4 min-h-[350px] bg-gray-50' aria-busy='true' />;
  }
  const toolbar = state ?? INITIAL_TOOLBAR_STATE;

  const setLink = () => {
    const previous = editor.getAttributes('link').href || '';
    const url = window.prompt('Link URL (https://…, or leave empty to remove the link)', previous);
    if (url === null) return; // cancelled
    const trimmed = url.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    const href = /^[a-z]+:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    if (!isAllowedLink(href)) {
      window.alert('Only http, https and mailto links are allowed.');
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
  };

  const addImage = () => {
    const url = window.prompt('Image URL (must start with https://)');
    if (!url) return;
    const src = url.trim();
    if (!isAllowedImage(src)) {
      window.alert('Image URLs must start with https://');
      return;
    }
    const alt = window.prompt('Describe the image for screen readers (alt text)', '') ?? '';
    editor.chain().focus().setImage({ src, alt: alt.trim() }).run();
  };

  const chain = () => editor.chain().focus();

  return (
    <div className='border border-black w-full sm:w-[700px] mt-4 bg-white'>
      <div className='flex flex-wrap items-center gap-1 border-b border-black p-1 bg-slate-50 sticky top-0 z-10' role='toolbar' aria-label='Formatting'>
        <ToolbarButton label='Heading 2' active={toolbar.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}>H2</ToolbarButton>
        <ToolbarButton label='Heading 3' active={toolbar.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}>H3</ToolbarButton>
        <Divider />
        <ToolbarButton label='Bold' active={toolbar.bold} onClick={() => chain().toggleBold().run()}><b>B</b></ToolbarButton>
        <ToolbarButton label='Italic' active={toolbar.italic} onClick={() => chain().toggleItalic().run()}><i>I</i></ToolbarButton>
        <ToolbarButton label='Underline' active={toolbar.underline} onClick={() => chain().toggleUnderline().run()}><u>U</u></ToolbarButton>
        <Divider />
        <ToolbarButton label='Bullet list' active={toolbar.bulletList} onClick={() => chain().toggleBulletList().run()}>• List</ToolbarButton>
        <ToolbarButton label='Numbered list' active={toolbar.orderedList} onClick={() => chain().toggleOrderedList().run()}>1. List</ToolbarButton>
        <ToolbarButton label='Quote' active={toolbar.blockquote} onClick={() => chain().toggleBlockquote().run()}>❝ Quote</ToolbarButton>
        <Divider />
        <ToolbarButton label='Link' active={toolbar.link} onClick={setLink}>Link</ToolbarButton>
        <ToolbarButton label='Image' onClick={addImage}>Image</ToolbarButton>
        <Divider />
        <ToolbarButton label='Undo' disabled={!toolbar.canUndo} onClick={() => chain().undo().run()}>↶</ToolbarButton>
        <ToolbarButton label='Redo' disabled={!toolbar.canRedo} onClick={() => chain().redo().run()}>↷</ToolbarButton>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
};

export default RichTextEditor;
