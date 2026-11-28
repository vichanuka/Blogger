'use client'
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { assets } from '@/Assets/assets';
import RichTextEditor from './RichTextEditor';
import { BLOG_CATEGORIES } from '@/lib/categories';
import { MAX_TAGS, normalizeTags } from '@/lib/tags';

const EMPTY_BLOG = {
  title: '',
  description: '',
  category: BLOG_CATEGORIES[0],
  authorId: '',
  tags: '', // comma-separated while editing; normalized by the server
  publishAt: '', // <input type="datetime-local"> value, in the admin's time zone
};
const FIELDS = Object.keys(EMPTY_BLOG);

const AUTOSAVE_PREFIX = 'blogger:autosave:';
const AUTOSAVE_DELAY_MS = 1000;

/** ISO date -> "2026-11-27T14:30" in the browser's time zone, for datetime-local inputs. */
function toLocalInputValue(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

const sameData = (a, b) => FIELDS.every((field) => (a[field] ?? '') === (b[field] ?? ''));

/**
 * Autosaved copy of the form for this post, if it differs from what the form starts with.
 * Returns { data, savedAt, baseUpdatedAt } or null. Browser only: the form is never server-rendered.
 */
function readAutosave(key, startData) {
  if (typeof window === 'undefined') return null;
  try {
    const saved = JSON.parse(window.localStorage.getItem(key) ?? 'null');
    if (!saved?.data || sameData(saved.data, startData)) return null;
    return saved;
  } catch {
    return null;
  }
}

function writeAutosave(key, value) {
  try {
    if (value) window.localStorage.setItem(key, JSON.stringify(value));
    else window.localStorage.removeItem(key);
  } catch {
    // Storage full or disabled: autosave is a convenience, so carry on without it.
  }
}

/**
 * Shared form for creating and editing blogs.
 *
 * Props:
 *   initialData  existing blog when editing ({ _id, title, description, category, authorId, author, image, status, tags, publishAt, updatedAt })
 *   onSubmit     async (formData) => boolean   — return true on success
 *   mode         "create" (thumbnail required, form clears after saving) or "edit" (thumbnail optional)
 *
 * Unsaved changes are kept in this browser's localStorage while typing, and offered back if the
 * page is closed or reloaded before saving. The thumbnail file can't be kept that way.
 *
 * Must not be server-rendered (it reads localStorage on first render): the create page loads it
 * with ssr: false, and the edit page only renders it after loading the post in the browser.
 */
const BlogForm = ({ initialData = null, onSubmit, mode = 'create' }) => {
  const isEdit = mode === 'edit';
  const status = initialData?.status ?? 'draft';
  const isPublished = status === 'published';
  const isScheduled = status === 'scheduled';

  const startData = useMemo(() => ({
    title: initialData?.title ?? EMPTY_BLOG.title,
    description: initialData?.description ?? EMPTY_BLOG.description,
    category: initialData?.category ?? EMPTY_BLOG.category,
    authorId: initialData?.authorId ?? EMPTY_BLOG.authorId,
    tags: (initialData?.tags ?? []).join(', '),
    publishAt: toLocalInputValue(initialData?.publishAt),
  }), [initialData]);

  const autosaveKey = `${AUTOSAVE_PREFIX}${initialData?._id ?? 'new'}`;

  const [data, setData] = useState(startData);
  const [restoreOffer, setRestoreOffer] = useState(() => readAutosave(autosaveKey, startData));
  const [lastAutosave, setLastAutosave] = useState(null);
  const [authors, setAuthors] = useState(null); // null while loading
  const [image, setImage] = useState(null); // newly chosen File, if any
  const [submitting, setSubmitting] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0); // bump to clear the file input
  const [editorKey, setEditorKey] = useState(0); // bump to reset the editor

  const dirty = !sameData(data, startData);

  useEffect(() => {
    let cancelled = false;
    axios.get('/api/authors')
      .then((response) => { if (!cancelled) setAuthors(response.data.authors); })
      .catch(() => { if (!cancelled) { setAuthors([]); toast.error('Failed to load authors'); } });
    return () => { cancelled = true; };
  }, []);

  // Autosave shortly after typing stops. Paused while a restore offer is showing, so the
  // older copy isn't overwritten before the admin decides what to do with it.
  useEffect(() => {
    if (restoreOffer) return;
    const timer = setTimeout(() => {
      if (!dirty) {
        writeAutosave(autosaveKey, null);
        setLastAutosave(null);
        return;
      }
      const savedAt = new Date().toISOString();
      writeAutosave(autosaveKey, { data, savedAt, baseUpdatedAt: initialData?.updatedAt ?? null });
      setLastAutosave(savedAt);
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [data, dirty, restoreOffer, autosaveKey, initialData]);

  // Ask before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Preview of a newly chosen file; freed when it changes or the form unmounts.
  const previewUrl = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const thumbnailSrc = previewUrl || initialData?.image || assets.upload_area;

  // The author shown in the picker: the chosen one, else (for posts from before authors existed)
  // the author with the same name, else the first author for a new post.
  const authorId = data.authorId
    || (isEdit ? authors?.find((a) => a.name === initialData?.author)?._id : authors?.[0]?._id)
    || '';

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setData((prev) => ({ ...prev, [name]: value }));
  };

  const restoreAutosave = () => {
    setData({ ...startData, ...restoreOffer.data });
    setEditorKey((k) => k + 1); // the editor reads its content only when created
    setRestoreOffer(null);
  };

  const discardAutosave = () => {
    writeAutosave(autosaveKey, null);
    setRestoreOffer(null);
  };

  const onSubmitHandler = async (e) => {
    e.preventDefault();
    if (submitting) return;

    // Which button was clicked: "draft", "scheduled" or "published".
    const submitter = e.nativeEvent.submitter?.value;
    const newStatus = ['published', 'scheduled'].includes(submitter) ? submitter : 'draft';

    // The editor isn't a native input, so "required" has to be checked here.
    if (!data.description.trim()) {
      toast.error('Please write some blog content');
      return;
    }
    if (!authorId) {
      toast.error('Please choose an author');
      return;
    }
    if (!isEdit && !image) {
      // The hidden file input can't show the browser's own "required" message.
      toast.error('Please upload a blog thumbnail');
      return;
    }

    let publishAtIso = null;
    if (newStatus === 'scheduled') {
      const when = data.publishAt ? new Date(data.publishAt) : null;
      if (!when || Number.isNaN(when.getTime())) {
        toast.error('Choose the date and time to publish');
        return;
      }
      if (when.getTime() < Date.now() + 60_000) {
        toast.error('The publish time must be at least a minute from now');
        return;
      }
      publishAtIso = when.toISOString();
    }

    const formData = new FormData();
    formData.append('title', data.title);
    formData.append('description', data.description);
    formData.append('category', data.category);
    formData.append('author_id', authorId);
    formData.append('tags', data.tags);
    formData.append('status', newStatus);
    if (publishAtIso) formData.append('publish_at', publishAtIso);
    if (image) formData.append('image', image); // when editing, no image = keep the current one

    setSubmitting(true);
    try {
      const ok = await onSubmit(formData);
      if (ok) {
        writeAutosave(autosaveKey, null);
        setLastAutosave(null);
        if (!isEdit) {
          setData(EMPTY_BLOG);
          setImage(null);
          setFileInputKey((k) => k + 1);
          setEditorKey((k) => k + 1);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Shows how the server will store the tags ("Web Design" -> "web-design").
  const tagPreview = normalizeTags(data.tags);

  let draftLabel = 'Save draft';
  let publishLabel = 'Publish';
  if (isEdit && isPublished) { draftLabel = 'Unpublish & save'; publishLabel = 'Update'; }
  else if (isEdit && isScheduled) { draftLabel = 'Unschedule & save draft'; publishLabel = 'Publish now'; }
  else if (isEdit) { publishLabel = 'Save & publish'; }

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const restoreTime = restoreOffer && new Date(restoreOffer.savedAt).toLocaleString();
  const changedSince = restoreOffer && isEdit && restoreOffer.baseUpdatedAt && restoreOffer.baseUpdatedAt !== initialData?.updatedAt;

  return (
    <form onSubmit={onSubmitHandler} className='pt-5 px-5 sm:pt-12 sm:pl-16 pb-12'>
      {restoreOffer && (
        <div role='status' className='max-w-[700px] mb-6 border border-black bg-yellow-50 p-4 text-sm'>
          <p className='font-medium'>You have unsaved changes from {restoreTime}.</p>
          <p className='text-gray-700 mt-1'>
            {changedSince && 'The post has been saved since then, so restoring will replace those newer changes. '}
            A thumbnail you chose isn&apos;t kept; pick it again if needed.
          </p>
          <div className='flex gap-3 mt-3'>
            <button type='button' onClick={restoreAutosave} className='border border-black px-3 py-1 bg-black text-white cursor-pointer'>Restore</button>
            <button type='button' onClick={discardAutosave} className='border border-black px-3 py-1 bg-white cursor-pointer'>Discard</button>
          </div>
        </div>
      )}

      <p className='text-xl'>{isEdit ? 'Thumbnail' : 'Upload thumbnail'}</p>
      <label htmlFor="image" className='inline-block cursor-pointer'>
        <Image
          src={thumbnailSrc}
          alt='Blog thumbnail'
          width={140}
          height={70}
          unoptimized={Boolean(previewUrl)}
          className='mt-4 object-cover'
        />
      </label>
      {isEdit && <p className='text-xs text-gray-500 mt-1'>Click the image to replace it. Leave it to keep the current one.</p>}
      <input
        key={`image-input-${fileInputKey}`}
        type="file"
        id="image"
        accept="image/jpeg,image/png,image/webp,image/gif"
        hidden
        onChange={(e) => setImage(e.target.files[0] ?? null)}
      />

      <p className='text-xl mt-4'>Blog Title</p>
      <input type="text" name="title" onChange={onChangeHandler} value={data.title} placeholder='Enter blog title' maxLength={150} className='border w-full sm:w-[500px] mt-4 px-4 py-3' required />

      <p className='text-xl mt-4'>Blog Description</p>
      {/* key: a new editor instance after the form is cleared or an autosave is restored.
          Prefixed, because keys must be unique among the form's children (the file input above has one too). */}
      <RichTextEditor
        key={`editor-${editorKey}`}
        value={data.description}
        onChange={(html) => setData((prev) => ({ ...prev, description: html }))}
      />

      <label htmlFor='author_id' className='block text-xl mt-4'>Author</label>
      {authors && authors.length === 0 ? (
        <p className='mt-4 text-sm'>
          No authors yet. <Link href='/admin/authors' className='underline'>Add an author</Link> first.
        </p>
      ) : (
        <div className='flex items-center gap-3 mt-4'>
          <select
            id='author_id'
            name="authorId"
            onChange={onChangeHandler}
            value={authorId}
            disabled={!authors}
            className='w-full sm:w-[300px] px-4 py-3 border bg-white'
          >
            {!authorId && <option value=''>{authors ? 'Choose an author' : 'Loading authors…'}</option>}
            {(authors ?? []).map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
          </select>
          <Link href='/admin/authors' className='text-sm underline text-gray-600'>Manage authors</Link>
        </div>
      )}

      <p className='text-xl mt-4'>Blog Category</p>
      <select name="category" onChange={onChangeHandler} value={data.category} className='w-40 mt-4 px-4 py-3 border text-gray-500'>
        {BLOG_CATEGORIES.map((category) => (
          <option key={category} value={category}>{category}</option>
        ))}
      </select>

      <p className='text-xl mt-4'>Tags <span className='text-sm text-gray-500'>(optional)</span></p>
      <input
        type="text"
        name="tags"
        onChange={onChangeHandler}
        value={data.tags}
        placeholder='e.g. react, web design, career'
        maxLength={400}
        className='border w-full sm:w-[500px] mt-4 px-4 py-3'
      />
      <p className='text-xs text-gray-500 mt-1'>
        Separate tags with commas, up to {MAX_TAGS}.
        {tagPreview.length > 0 && <> Saved as: {tagPreview.map((t) => `#${t}`).join(' ')}</>}
      </p>

      <div className='flex flex-wrap gap-4 mt-8'>
        <button type="submit" value="draft" disabled={submitting} className='h-12 px-4 min-w-40 border border-black bg-white text-black flex items-center justify-center disabled:opacity-60 disabled:cursor-wait'>
          {submitting ? 'Saving…' : draftLabel}
        </button>
        <button type="submit" value="published" disabled={submitting} className='h-12 px-4 min-w-40 bg-black text-white flex items-center justify-center disabled:opacity-60 disabled:cursor-wait'>
          {submitting ? 'Saving…' : publishLabel}
        </button>
      </div>

      {/* A published post is already live, so there's nothing to schedule. */}
      {!isPublished && (
        <fieldset className='mt-6 border border-gray-300 p-4 max-w-[500px]'>
          <legend className='px-1 text-sm font-medium'>{isScheduled ? 'Scheduled' : 'Or publish later'}</legend>
          <div className='flex flex-wrap items-center gap-3'>
            <input
              type='datetime-local'
              name='publishAt'
              value={data.publishAt}
              onChange={onChangeHandler}
              aria-label='Publish date and time'
              className='border px-3 py-2'
            />
            <button type='submit' value='scheduled' disabled={submitting} className='h-10 px-4 border border-black bg-white disabled:opacity-60 disabled:cursor-wait'>
              {isScheduled ? 'Update schedule' : 'Schedule'}
            </button>
          </div>
          <p className='text-xs text-gray-500 mt-2'>Time zone: {timeZone}. The post goes live by itself at this time.</p>
        </fieldset>
      )}

      <p className='text-xs text-gray-500 mt-4' aria-live='polite'>
        {lastAutosave
          ? `Unsaved changes kept on this device (${new Date(lastAutosave).toLocaleTimeString()}).`
          : ' '}
      </p>
    </form>
  );
};

export default BlogForm;
