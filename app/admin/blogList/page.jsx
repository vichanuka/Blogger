'use client'
import React, { useState, useEffect, useCallback } from 'react'
import BlogTableItem from '@/Components/AdminComponents/BlogTableItem'
import axios from 'axios'
import { toast } from 'react-toastify'

const PAGE_SIZE = 10

const Page = () => {
  const [blogs, setBlogs] = useState([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [busyId, setBusyId] = useState(null) // row with a request in flight
  const [reloadToken, setReloadToken] = useState(0) // bump to re-fetch the current page

  // Load the current page (all=1 includes drafts, admin only).
  useEffect(() => {
    let cancelled = false
    axios.get('/api/blog', { params: { all: 1, page, limit: PAGE_SIZE } })
      .then((response) => {
        if (cancelled) return
        const data = response.data
        // The last page became empty (e.g. after a delete): step back one page.
        if (data.blogs.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }
        setBlogs(data.blogs)
        setTotalPages(data.totalPages)
        setTotal(data.total)
      })
      .catch((error) => {
        if (!cancelled) toast.error(error.response?.data?.error || 'Failed to load blogs')
      })
    return () => { cancelled = true }
  }, [page, reloadToken])

  const reload = useCallback(() => setReloadToken((t) => t + 1), [])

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
      reload()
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

  const sendNewsletter = async (mongoId, title) => {
    if (!window.confirm(`Email "${title}" to all confirmed subscribers now? This can only be done once per post.`)) return
    setBusyId(mongoId)
    try {
      const response = await axios.post('/api/blog/newsletter', null, { params: { id: mongoId } })
      toast.success(response.data.message)
      setBlogs((prev) => prev.map((blog) => (blog._id === mongoId ? { ...blog, newsletterSentAt: response.data.newsletterSentAt } : blog)))
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send the newsletter')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className='flex-1 pt-5 px-5 sm:pt-12 sm:pl-16'>
      <h1>All blogs <span className='text-sm text-gray-500'>({total} total)</span></h1>
      <div className='relative h-[75vh] max-w-[950px] overflow-x-auto mt-4 border border-gray-400 scrollbar-hide'>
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
                slug={item.slug}
                title={item.title}
                author={item.author}
                authorImg={item.authorImg}
                date={item.date}
                status={item.status}
                newsletterSentAt={item.newsletterSentAt}
                deleteBlog={deleteBlog}
                sendNewsletter={sendNewsletter}
                toggleStatus={toggleStatus}
                busy={busyId === item._id}
              />
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className='flex items-center gap-4 max-w-[950px] mt-4 mb-8'>
          <button
            type='button'
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className='border border-black px-3 py-1 text-sm bg-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed'
          >
            ← Previous
          </button>
          <span className='text-sm text-gray-600'>Page {page} of {totalPages}</span>
          <button
            type='button'
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className='border border-black px-3 py-1 text-sm bg-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed'
          >
            Next →
          </button>
        </div>
      )}
    </div>
  )
}

export default Page
