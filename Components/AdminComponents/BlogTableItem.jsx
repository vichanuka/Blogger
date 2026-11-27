import { assets } from '@/Assets/assets'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

export const STATUS_LABELS = { published: 'Published', scheduled: 'Scheduled', draft: 'Draft' }

const STATUS_STYLES = {
    published: 'bg-green-50 text-green-700 border-green-700',
    scheduled: 'bg-blue-50 text-blue-800 border-blue-700',
    draft: 'bg-yellow-50 text-yellow-800 border-yellow-700',
}

export const StatusBadge = ({ status }) => (
    <span className={`inline-block px-2 py-0.5 text-xs font-semibold border ${STATUS_STYLES[status] ?? STATUS_STYLES.draft}`}>
        {STATUS_LABELS[status] ?? 'Draft'}
    </span>
)

const formatDateTime = (value) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const ActionButton = ({ onClick, disabled, className = 'text-gray-700 hover:text-black', children }) => (
    <button
        type='button'
        onClick={onClick}
        disabled={disabled}
        className={`text-xs underline whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-wait ${className}`}
    >
        {children}
    </button>
)

const BlogTableItem = ({ authorImg, title, author, date, status, publishAt, slug, mongoId, newsletterSentAt, deleteBlog, changeStatus, sendNewsletter, busy }) => {
    const published = status === 'published';
    const scheduled = status === 'scheduled';

    return (
        <tr className='border-b bg-white'>
            <th scope='row' className='items-center gap-3 hidden sm:flex px-6 py-4 font-medium text-gray-900 whitespace-nowrap'>
                <Image src={authorImg ? authorImg : assets.profile_icon} alt='' width={40} height={40} />
                <p>{author}</p>
            </th>
            <td className='px-6 py-4'>
                {/* Admins can open drafts and scheduled posts too, to preview them. */}
                <Link href={`/blogs/${slug}`} target='_blank' className='hover:underline'>
                    {title ? title : "No title"}
                </Link>
            </td>
            <td className='px-6 py-4 whitespace-nowrap'>
                {new Date(date).toDateString()}
            </td>
            <td className='px-6 py-4'>
                <div className='flex flex-col items-start gap-2'>
                    <StatusBadge status={status} />
                    {scheduled && publishAt && (
                        <span className='text-xs text-gray-600 whitespace-nowrap'>Goes live {formatDateTime(publishAt)}</span>
                    )}
                    {scheduled ? (
                        <>
                            <ActionButton onClick={() => changeStatus(mongoId, 'published')} disabled={busy}>Publish now</ActionButton>
                            <ActionButton onClick={() => changeStatus(mongoId, 'draft')} disabled={busy}>Cancel schedule</ActionButton>
                        </>
                    ) : (
                        <ActionButton onClick={() => changeStatus(mongoId, published ? 'draft' : 'published')} disabled={busy}>
                            {published ? 'Unpublish' : 'Publish'}
                        </ActionButton>
                    )}
                    {newsletterSentAt ? (
                        <span className='text-xs text-gray-500 whitespace-nowrap' title='This post was emailed to subscribers'>
                            Emailed {new Date(newsletterSentAt).toLocaleDateString()}
                        </span>
                    ) : published && (
                        <ActionButton onClick={() => sendNewsletter(mongoId, title)} disabled={busy} className='text-blue-700 hover:text-blue-900'>
                            Email subscribers
                        </ActionButton>
                    )}
                </div>
            </td>
            <td className='px-6 py-4'>
                <div className='flex items-center gap-3'>
                    <Link
                        href={`/admin/editBlog/${mongoId}`}
                        className='px-2 py-1 border border-black text-xs font-medium text-black bg-white hover:bg-gray-100'
                    >
                        Edit
                    </Link>
                    <button
                        type='button'
                        onClick={() => deleteBlog(mongoId, title)}
                        disabled={busy}
                        aria-label={`Delete ${title}`}
                        className='px-2 cursor-pointer disabled:opacity-50 disabled:cursor-wait'
                    >
                        X
                    </button>
                </div>
            </td>
        </tr>
    )
}

export default BlogTableItem
