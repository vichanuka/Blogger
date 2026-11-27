'use client'
import axios from 'axios';
import { toast } from 'react-toastify';
import dynamic from 'next/dynamic';

// Browser-only: the form restores autosaved changes from localStorage when it first renders.
const BlogForm = dynamic(() => import('@/Components/AdminComponents/BlogForm'), {
  ssr: false,
  loading: () => <p className='pt-5 px-5 sm:pt-12 sm:pl-16 text-gray-500'>Loading editor…</p>,
});

const Page = () => {
  const createBlog = async (formData) => {
    try {
      const response = await axios.post('/api/blog', formData);
      if (response.data.success) {
        toast.success(response.data.message);
        return true;
      }
      toast.error(response.data.message);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Something went wrong');
    }
    return false;
  };

  return <BlogForm mode="create" onSubmit={createBlog} />;
};

export default Page;
