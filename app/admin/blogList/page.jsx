'use client'
import React, { useState, useEffect } from 'react'
import BlogTableItem from '@/Components/AdminComponents/BlogTableItem'
import axios from 'axios'
import { toast } from 'react-toastify'

const Page = () => {
  const [blogs, setBlogs] = useState([])
  const [busyId, setBusyId] = useState(null) // row with a request in flight

  const fetchBlogs = async () => {
    try {
      // all=1 includes drafts (admin only)
      const response = await axios.get('/api/blog', { params: { all: 1 } })
      setBlogs(response.data.blogs)
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to load blogs')
    }
  }

  const deleteBlog = async (mongoId) => {
    setBusyId(mongoId)
    try {
      const response = await axios.delete('/api/blog', {
        params: { id: mongoId },
      })
      toast.success(response.data.message)
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete blog')
    } finally {
      setBusyId(null)
      await fetchBlogs()
    }
  }

  const toggleStatus = async (mongoId, status) => {
    setBusyId(mongoId)
    try {
      const response = await axios.patch('/api/blog', { status }, { params: { id: mongoId } })
      toast.success(response.data.message)
      // Update just this row instead of reloading the whole list.
      setBlogs((prev) => prev.map((blog) => (blog._id === mongoId ? { ...blog, status: response.data.blog.status } : blog)))
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update status')
    } finally {
      setBusyId(null)
    }
  }

  useEffect(() => {
    fetchBlogs()
  }, [])

  const draftCount = blogs.filter((blog) => blog.status !== 'published').length

  return (
    <div className='flex-1 pt-5 px-5 sm:pt-12 sm:pl-16'>
      <h1>All blogs <span className='text-sm text-gray-500'>({blogs.length} total, {draftCount} draft{draftCount === 1 ? '' : 's'})</span></h1>
      <div className='relative h-[80vh] max-w-[950px] overflow-x-auto mt-4 border border-gray-400 scrollbar-hide'>
        <table className='w-full text-sm text-gray-500'>
          <thead className='text-sm text-gray-700 text-left uppercase bg-gray-50'>
            <tr>
              <th scope='col' className='hidden sm:block px-6 py-3'>
                Author name
              </th>
              <th scope='col' className='px-6 py-3'>
                Blog title
              </th>
              <th scope='col' className='px-6 py-3'>
                Blog date
              </th>
              <th scope='col' className='px-6 py-3'>
                Status
              </th>
              <th scope='col' className='px-6 py-3'>
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {blogs.map((item) => (
              <BlogTableItem
                key={item._id}
                mongoId={item._id}
                title={item.title}
                author={item.author}
                authorImg={item.authorImg}
                date={item.date}
                status={item.status}
                deleteBlog={deleteBlog}
                toggleStatus={toggleStatus}
                busy={busyId === item._id}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default Page
