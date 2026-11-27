'use client'
import React, { Suspense, useState, useEffect, useCallback } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import BlogTableItem from '@/Components/AdminComponents/BlogTableItem'
import axios from 'axios'
import { toast } from 'react-toastify'
import { BLOG_CATEGORIES } from '@/lib/categories'

const PAGE_SIZE = 10

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'published', label: 'Published' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'draft', label: 'Drafts' },
]

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'updated', label: 'Recently edited' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'publishAt', label: 'Scheduled time' },
]

const selectClass = 'border border-gray-400 px-3 py-2 text-sm bg-white'

// The filters live in the URL (?q=&status=&category=&author=&sort=&page=), so they survive a
// reload and the browser's back button returns to the same view after editing a post.
const BlogListPage = () => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const paramsKey = searchParams.toString()

  const q = searchParams.get('q') ?? ''
  const status = searchParams.get('status') ?? ''
  const category = searchParams.get('category') ?? ''
  const author = searchParams.get('author') ?? ''
  const sort = searchParams.get('sort') ?? 'newest'
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1)

  const [search, setSearch] = useState(q) // what's typed; goes into the URL after a pause
  const [blogs, setBlogs] = useState([])
  const [authors, setAuthors] = useState([])
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null) // row with a request in flight
  const [reloadToken, setReloadToken] = useState(0) // bump to re-fetch the current page

  /** Changes some filters. Any change other than the page goes back to page 1. */
  const updateParams = useCallback((updates) => {
    const next = new URLSearchParams(paramsKey)
    for (const [key, value] of Object.entries(updates)) {
      if (value === '' || value == null || (key === 'sort' && value === 'newest') || (key === 'page' && value === 1)) next.delete(key)
      else next.set(key, String(value))
    }
    if (!('page' in updates)) next.delete('page')
    const query = next.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [paramsKey, pathname, router])

  // Search after the admin pauses typing, not on every keystroke.
  useEffect(() => {
    if (search.trim() === q) return
    const timer = setTimeout(() => updateParams({ q: search.trim() }), 300)
    return () => clearTimeout(timer)
  }, [search, q, updateParams])

  useEffect(() => {
    let cancelled = false
    axios.get('/api/authors')
      .then((response) => { if (!cancelled) setAuthors(response.data.authors) })
      .catch(() => {}) // the author filter just stays empty
    return () => { cancelled = true }
  }, [])

  // Load the current page (all=1 includes drafts and scheduled posts, admin only).
  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams(paramsKey)
    params.set('all', '1')
    params.set('limit', String(PAGE_SIZE))
    axios.get(`/api/blog?${params}`)
      .then((response) => {
        if (cancelled) return
        const data = response.data
        // The last page became empty (e.g. after a delete): step back one page.
        if (data.blogs.length === 0 && page > 1) {
          updateParams({ page: page - 1 })
          return
        }
        setBlogs(data.blogs)
        setTotalPages(data.totalPages)
        setTotal(data.total)
      })
      .catch((error) => {
        if (!cancelled) toast.error(error.response?.data?.error || 'Failed to load blogs')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [paramsKey, page, reloadToken, updateParams])

  const reload = useCallback(() => setReloadToken((t) => t + 1), [])

  const deleteBlog = async (mongoId, title) => {
    if (!window.confirm(`Delete "${title}"? This can't be undone.`)) return
    setBusyId(mongoId)
    try {
      const response = await axios.delete('/api/blog', { params: { id: mongoId } })
      toast.success(response.data.message)
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete blog')
    } finally {
      setBusyId(null)
      reload()
    }
  }

  const changeStatus = async (mongoId, newStatus) => {
    setBusyId(mongoId)
    try {
      const response = await axios.patch('/api/blog', { status: newStatus }, { params: { id: mongoId } })
      toast.success(response.data.message)
      const updated = response.data.blog
      if (status && updated.status !== status) {
        reload() // it no longer matches the status filter
      } else {
        // Update just this row instead of reloading the whole list.
        setBlogs((prev) => prev.map((blog) => (blog._id === mongoId ? { ...blog, ...updated, _id: blog._id } : blog)))
      }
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

  const filtered = Boolean(q || status || category || author)

  return (
    <div className='flex-1 pt-5 px-5 sm:pt-12 sm:pl-16'>
      <h1>All blogs <span className='text-sm text-gray-500'>({total} {filtered ? 'matching' : 'total'})</span></h1>

      <div className='flex flex-wrap items-center gap-3 mt-4 max-w-[950px]'>
        <input
          type='search'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder='Search title or author'
          aria-label='Search posts by title or author'
          className='border border-gray-400 px-3 py-2 text-sm flex-1 min-w-[200px]'
        />
        <select value={status} onChange={(e) => updateParams({ status: e.target.value })} aria-label='Filter by status' className={selectClass}>
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select value={category} onChange={(e) => updateParams({ category: e.target.value })} aria-label='Filter by category' className={selectClass}>
          <option value=''>All categories</option>
          {BLOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={author} onChange={(e) => updateParams({ author: e.target.value })} aria-label='Filter by author' className={selectClass}>
          <option value=''>All authors</option>
          {authors.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
        </select>
        <select value={sort} onChange={(e) => updateParams({ sort: e.target.value })} aria-label='Sort by' className={selectClass}>
          {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {filtered && (
          <button type='button' onClick={() => { setSearch(''); router.replace(pathname, { scroll: false }) }} className='text-sm underline cursor-pointer'>
            Clear filters
          </button>
        )}
      </div>

      <div className='relative h-[70vh] max-w-[950px] overflow-x-auto mt-4 border border-gray-400 scrollbar-hide'>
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
                publishAt={item.publishAt}
                newsletterSentAt={item.newsletterSentAt}
                deleteBlog={deleteBlog}
                sendNewsletter={sendNewsletter}
                changeStatus={changeStatus}
                busy={busyId === item._id}
              />
            ))}
          </tbody>
        </table>
        {!loading && blogs.length === 0 && (
          <p className='text-center text-gray-500 py-10'>{filtered ? 'No posts match these filters.' : 'No posts yet.'}</p>
        )}
      </div>

      {totalPages > 1 && (
        <div className='flex items-center gap-4 max-w-[950px] mt-4 mb-8'>
          <button
            type='button'
            onClick={() => updateParams({ page: Math.max(1, page - 1) })}
            disabled={page <= 1}
            className='border border-black px-3 py-1 text-sm bg-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed'
          >
            ← Previous
          </button>
          <span className='text-sm text-gray-600'>Page {page} of {totalPages}</span>
          <button
            type='button'
            onClick={() => updateParams({ page: Math.min(totalPages, page + 1) })}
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

// useSearchParams needs a Suspense boundary so the rest of the page can be prerendered.
const Page = () => (
  <Suspense fallback={<p className='pt-5 px-5 sm:pt-12 sm:pl-16 text-gray-500'>Loading…</p>}>
    <BlogListPage />
  </Suspense>
)

export default Page
