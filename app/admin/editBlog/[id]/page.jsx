'use client'
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { toast } from 'react-toastify';
import BlogForm from '@/Components/AdminComponents/BlogForm';
import { StatusBadge } from '@/Components/AdminComponents/BlogTableItem';

const Page = ({ params }) => {
  const { id } = use(params);
  const router = useRouter();
  const [blog, setBlog] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    // The admin session cookie lets this load drafts as well as published posts.
    axios.get('/api/blog', { params: { id } })
      .then((response) => { if (!cancelled) setBlog(response.data); })
      .catch((err) => {
        if (cancelled) return;
        const status = err.response?.status;
        setError(status === 404 || status === 400 ? 'Blog not found.' : 'Failed to load blog.');
      });
    return () => { cancelled = true; };
  }, [id]);

  const updateBlog = async (formData) => {
    try {
      const response = await axios.put('/api/blog', formData, { params: { id } });
      if (response.data.success) {
        toast.success(response.data.message);
        router.push('/admin/blogList');
        return true;
      }
      toast.error(response.data.message);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong');
    }
    return false;
  };

  if (error) {
    return (
      <div className='pt-5 px-5 sm:pt-12 sm:pl-16'>
        <p className='text-red-600'>{error}</p>
        <Link href='/admin/blogList' className='underline mt-4 inline-block'>Back to blog list</Link>
      </div>
    );
  }

  if (!blog) {
    return <p className='pt-5 px-5 sm:pt-12 sm:pl-16 text-gray-500'>Loading blog…</p>;
  }

  return (
    <div>
      <div className='pt-5 px-5 sm:pt-12 sm:pl-16 flex items-center gap-3'>
        <h1 className='text-2xl font-semibold'>Edit blog</h1>
        <StatusBadge status={blog.status} />
        {blog.status === 'scheduled' && blog.publishAt && (
          <span className='text-sm text-gray-600'>
            goes live {new Date(blog.publishAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          </span>
        )}
        <Link href={`/blogs/${blog.slug}`} target='_blank' className='text-sm underline text-gray-600'>View</Link>
      </div>
      {/* key: start a fresh form if a different blog is loaded */}
      <BlogForm key={blog._id} mode="edit" initialData={blog} onSubmit={updateBlog} />
    </div>
  );
};

export default Page;
