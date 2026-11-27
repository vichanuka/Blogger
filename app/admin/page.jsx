'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import axios from 'axios'
import { STATUS_LABELS } from '@/Components/AdminComponents/BlogTableItem'

// Admin home: what's published, what's coming, how the newsletter is doing.

const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : ''

const Tile = ({ label, value, detail, href }) => {
  const body = (
    <>
      <p className='text-sm text-gray-600'>{label}</p>
      <p className='text-3xl font-semibold mt-1 tabular-nums'>{value}</p>
      {detail && <p className='text-xs text-gray-600 mt-2'>{detail}</p>}
    </>
  )
  const className = 'block border border-black bg-white p-4 shadow-[-5px_5px_0px_#000000]'
  return href ? <Link href={href} className={`${className} hover:bg-gray-50`}>{body}</Link> : <div className={className}>{body}</div>
}

const Panel = ({ title, action, children }) => (
  <section className='border border-black bg-white p-4'>
    <div className='flex items-center justify-between mb-3'>
      <h2 className='font-semibold'>{title}</h2>
      {action}
    </div>
    {children}
  </section>
)

const Empty = ({ children }) => <p className='text-sm text-gray-500'>{children}</p>

const Page = () => {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    axios.get('/api/admin/stats')
      .then((response) => { if (!cancelled) setStats(response.data) })
      .catch((err) => { if (!cancelled) setError(err.response?.data?.message || 'Failed to load the dashboard') })
    return () => { cancelled = true }
  }, [])

  if (error) return <p className='pt-5 px-5 sm:pt-12 sm:pl-16 text-red-600'>{error}</p>
  if (!stats) return <p className='pt-5 px-5 sm:pt-12 sm:pl-16 text-gray-500'>Loading dashboard…</p>

  const { posts, subscribers, newsletter } = stats
  const maxCategory = Math.max(1, ...stats.categories.map((c) => c.count))

  return (
    <div className='flex-1 pt-5 px-5 sm:pt-12 sm:pl-16 pb-12 max-w-[1000px]'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h1 className='text-2xl font-semibold'>Dashboard</h1>
        <Link href='/admin/addBlog' className='border border-black px-4 py-2 text-sm font-medium bg-black text-white'>
          + New post
        </Link>
      </div>

      <div className='grid grid-cols-2 lg:grid-cols-4 gap-5 mt-6'>
        <Tile label='Published posts' value={posts.published} detail={`${posts.total} in total`} href='/admin/blogList?status=published' />
        <Tile label='Drafts' value={posts.draft} href='/admin/blogList?status=draft' />
        <Tile label='Scheduled' value={posts.scheduled} href='/admin/blogList?status=scheduled&sort=publishAt' />
        <Tile
          label='Subscribers'
          value={subscribers.confirmed}
          detail={`+${subscribers.newLast30Days} in the last 30 days · ${subscribers.pending} pending`}
          href='/admin/subscription'
        />
      </div>

      <div className='grid md:grid-cols-2 gap-5 mt-8'>
        <Panel title='Coming up' action={<Link href='/admin/blogList?status=scheduled&sort=publishAt' className='text-xs underline'>All scheduled</Link>}>
          {stats.upcoming.length === 0 ? (
            <Empty>Nothing scheduled. Pick “Schedule” when saving a post to publish it later.</Empty>
          ) : (
            <ul className='space-y-2'>
              {stats.upcoming.map((post) => (
                <li key={post._id} className='flex justify-between gap-3 text-sm'>
                  <Link href={`/admin/editBlog/${post._id}`} className='hover:underline truncate'>{post.title}</Link>
                  <span className='text-gray-600 whitespace-nowrap'>{formatDateTime(post.publishAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title='Recently edited' action={<Link href='/admin/blogList?sort=updated' className='text-xs underline'>All posts</Link>}>
          {stats.recent.length === 0 ? (
            <Empty>No posts yet.</Empty>
          ) : (
            <ul className='space-y-2'>
              {stats.recent.map((post) => (
                <li key={post._id} className='flex justify-between gap-3 text-sm'>
                  <Link href={`/admin/editBlog/${post._id}`} className='hover:underline truncate'>{post.title}</Link>
                  <span className='text-gray-600 whitespace-nowrap'>{STATUS_LABELS[post.status] ?? post.status}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title='Published posts by category'>
          {/* One series, so plain black bars with the numbers written beside them. */}
          <ul className='space-y-2'>
            {stats.categories.map(({ category, count }) => (
              <li key={category} className='grid grid-cols-[90px_1fr_32px] items-center gap-3 text-sm'>
                <span>{category}</span>
                <span className='h-3 bg-gray-100'>
                  <span className='block h-3 bg-black rounded-r' style={{ width: `${(count / maxCategory) * 100}%` }} />
                </span>
                <span className='text-right tabular-nums'>{count}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title='Newsletter'>
          {newsletter.lastSent ? (
            <div className='text-sm space-y-1'>
              <p>
                Last emailed: <Link href={`/blogs/${newsletter.lastSent.slug}`} target='_blank' className='underline'>{newsletter.lastSent.title}</Link>
              </p>
              <p className='text-gray-600'>
                {formatDateTime(newsletter.lastSent.newsletterSentAt)}
                {newsletter.lastSent.newsletterStats?.sent != null && ` · ${newsletter.lastSent.newsletterStats.sent} delivered`}
                {newsletter.lastSent.newsletterStats?.failed ? ` · ${newsletter.lastSent.newsletterStats.failed} failed` : ''}
              </p>
              <p className='text-gray-600'>{newsletter.postsSent} post(s) emailed, {newsletter.emailsSent} emails in total.</p>
            </div>
          ) : (
            <Empty>No post has been emailed yet. Use “Email subscribers” in the blog list.</Empty>
          )}
        </Panel>

        <Panel title='Most used tags'>
          {stats.topTags.length === 0 ? (
            <Empty>No tags on published posts yet.</Empty>
          ) : (
            <ul className='flex flex-wrap gap-2'>
              {stats.topTags.map(({ tag, count }) => (
                <li key={tag}>
                  <Link href={`/tag/${tag}`} target='_blank' className='inline-block border border-black px-2 py-0.5 text-sm hover:bg-gray-100'>
                    #{tag} <span className='text-gray-500'>{count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title='Authors' action={<Link href='/admin/authors' className='text-xs underline'>Manage</Link>}>
          <p className='text-sm'>{stats.authors} author(s).</p>
        </Panel>
      </div>
    </div>
  )
}

export default Page
