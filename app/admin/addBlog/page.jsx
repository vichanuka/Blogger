'use client'
import axios from 'axios';
import { toast } from 'react-toastify';
import BlogForm from '@/Components/AdminComponents/BlogForm';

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
