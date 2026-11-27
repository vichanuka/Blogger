'use client'
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { assets } from '@/Assets/assets';
import RichTextEditor from './RichTextEditor';
import { BLOG_CATEGORIES } from '@/lib/categories';
import { MAX_TAGS, normalizeTags } from '@/lib/tags';


const EMPTY_BLOG = {
  title: '',
  description: '',
  category: BLOG_CATEGORIES[0],
  author: '',
  authorImg: '/author_img.png',
  tags: '', // comma-separated while editing; normalized by the server
};

/**
 * Shared form for creating and editing blogs.
 *
 * Props:
 *   initialData  existing blog when editing ({ title, description, category, author, authorImg, image, status, tags })
 *   onSubmit     async (formData) => boolean   — return true on success
 *   mode         "create" (thumbnail required, form clears after saving) or "edit" (thumbnail optional)
 */
const BlogForm = ({ initialData = null, onSubmit, mode = 'create' }) => {
  const isEdit = mode === 'edit';
  const startData = useMemo(() => ({
    title: initialData?.title ?? EMPTY_BLOG.title,
    description: initialData?.description ?? EMPTY_BLOG.description,
    category: initialData?.category ?? EMPTY_BLOG.category,
    author: initialData?.author ?? EMPTY_BLOG.author,
    authorImg: initialData?.authorImg ?? EMPTY_BLOG.authorImg,
    tags: (initialData?.tags ?? []).join(', '),
  }), [initialData]);

  const [data, setData] = useState(startData);
  const [image, setImage] = useState(null); // newly chosen File, if any
  const [submitting, setSubmitting] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0); // bump to clear the file input
  const [editorKey, setEditorKey] = useState(0); // bump to reset the editor

  // Preview of a newly chosen file; freed when it changes or the form unmounts.
  const previewUrl = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const thumbnailSrc = previewUrl || initialData?.image || assets.upload_area;

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setData((prev) => ({ ...prev, [name]: value }));
  };

  const onSubmitHandler = async (e) => {
    e.preventDefault();
    if (submitting) return;

    // Which button was clicked: "draft" or "published".
    const status = e.nativeEvent.submitter?.value === 'published' ? 'published' : 'draft';

    // The editor isn't a native input, so "required" has to be checked here.
    if (!data.description.trim()) {
      toast.error('Please write some blog content');
      return;
    }

    if (!isEdit && !image) {
      // The hidden file input can't show the browser's own "required" message.
      toast.error('Please upload a blog thumbnail');
      return;
    }

    const formData = new FormData();
    formData.append('title', data.title);
    formData.append('description', data.description);
    formData.append('category', data.category);
    formData.append('author', data.author);
    formData.append('author_img', data.authorImg);
    formData.append('tags', data.tags);
    formData.append('status', status);
    if (image) formData.append('image', image); // when editing, no image = keep the current one

    setSubmitting(true);
    try {
      const ok = await onSubmit(formData);
      if (ok && !isEdit) {
        setData(EMPTY_BLOG);
        setImage(null);
        setFileInputKey((k) => k + 1);
        setEditorKey((k) => k + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Shows how the server will store the tags ("Web Design" -> "web-design").
  const tagPreview = normalizeTags(data.tags);

  const isPublished = initialData?.status === 'published';
  const draftLabel = isEdit ? (isPublished ? 'Unpublish & save' : 'Save draft') : 'Save draft';
  const publishLabel = isEdit ? (isPublished ? 'Update' : 'Save & publish') : 'Publish';

  return (
    <form onSubmit={onSubmitHandler} className='pt-5 px-5 sm:pt-12 sm:pl-16 pb-12'>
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
        key={fileInputKey}
        type="file"
        id="image"
        accept="image/jpeg,image/png,image/webp,image/gif"
        hidden
        onChange={(e) => setImage(e.target.files[0] ?? null)}
      />

      <p className='text-xl mt-4'>Blog Title</p>
      <input type="text" name="title" onChange={onChangeHandler} value={data.title} placeholder='Enter blog title' maxLength={150} className='border w-full sm:w-[500px] mt-4 px-4 py-3' required />

      <p className='text-xl mt-4'>Blog Description</p>
      {/* key: a new editor instance after the create form is cleared */}
      <RichTextEditor
        key={editorKey}
        value={data.description}
        onChange={(html) => setData((prev) => ({ ...prev, description: html }))}
      />

      <p className='text-xl mt-4'>Author</p>
      <input type="text" name="author" onChange={onChangeHandler} value={data.author} placeholder='Author name' maxLength={60} className='border w-full sm:w-[500px] mt-4 px-4 py-3' required />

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
    </form>
  );
};

export default BlogForm;
