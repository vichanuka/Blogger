'use client'
import Image from 'next/image';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { assets } from '@/Assets/assets';

const Page = () => {
  const [image, setImage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState({
    title: '',
    description: '',
    category: 'Startup',
    author: 'Unknown',
    authorImg: '/author_img.png',
  });

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  const onSubmitHandler = async (e) => {
    e.preventDefault();
    if (submitting) return;

    // Which button was clicked: "draft" (Save draft) or "published" (Publish).
    const status = e.nativeEvent.submitter?.value === 'published' ? 'published' : 'draft';

    if (!image) {
      toast.error('Please upload a blog thumbnail');
      return;
    }

    const formData = new FormData();
    formData.append('title', data.title);
    formData.append('description', data.description);
    formData.append('category', data.category);
    formData.append('author', data.author);
    formData.append('author_img', data.authorImg);
    formData.append('image', image);
    formData.append('status', status);

    setSubmitting(true);
    try {
      const response = await axios.post('/api/blog', formData);

      if (response.data.success) {
        toast.success(response.data.message);
        setImage(false);
        setData({
          title: '',
          description: '',
          category: 'Startup',
          author: 'Chanuka Dilshan',
          authorImg: '/author_img.png',
        });

      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
    <form onSubmit={onSubmitHandler} className='pt-5 px-5 sm:pt-12 sm:pl-16'>
      <p className='text-xl'>Upload thumbnail</p>
      <label htmlFor="image">
        <Image src={!image ? assets.upload_area : URL.createObjectURL(image)} alt='' width={140} height={700} className='mt-4'  />
      </label>
      <input type="file" name="" id="image" accept="image/jpeg,image/png,image/webp,image/gif" hidden required onChange={(e) => setImage(e.target.files[0])} />
      <p className='text-xl mt-4'>Blog Title</p>
      <input type="text" name="title" onChange={onChangeHandler} value={data.title} placeholder='Enter blog title' className='border w-full sm:w-[500px] mt-4 px-4 py-3' required />

      <p className='text-xl mt-4'>Blog Description</p>
      <textarea name="description" onChange={onChangeHandler} value={data.description} placeholder='Enter blog content here.' className='border w-full sm:w-[500px] mt-4 px-4 py-3' rows={6} required ></textarea>

      <p className='text-xl mt-4'>Blog Category</p>
      <select  name="category" onChange={onChangeHandler} value={data.category} className='w-40 mt-4 px-4 py3 border text-gray-500'>
        <option value="Startup">Startup</option>
        <option value="Technology">Technology</option>
        <option value="Lifestyle">Lifestyle</option>
      </select>
      <br></br>
    
      <div className='flex gap-4 mt-8'>
        <button type="submit" name="status" value="draft" disabled={submitting} className='h-12 w-40 border border-black bg-white text-black flex items-center justify-center disabled:opacity-60 disabled:cursor-wait'>
          {submitting ? 'Saving…' : 'Save draft'}
        </button>
        <button type="submit" name="status" value="published" disabled={submitting} className='h-12 w-40 bg-black text-white flex items-center justify-center disabled:opacity-60 disabled:cursor-wait'>
          {submitting ? 'Saving…' : 'Publish'}
        </button>
      </div>
    </form>
  </>
  )
}

export default Page