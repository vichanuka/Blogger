import { assets } from '@/Assets/assets'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

const StatusBadge = ({ status }) => {
    const published = status === 'published';
    return (
        <span className={`inline-block px-2 py-0.5 text-xs font-semibold border ${published ? 'bg-green-50 text-green-700 border-green-700' : 'bg-yellow-50 text-yellow-800 border-yellow-700'}`}>
            {published ? 'Published' : 'Draft'}
        </span>
    );
};

const BlogTableItem = ({ authorImg, title, author, date, status, slug, mongoId, newsletterSentAt, deleteBlog, toggleStatus, sendNewsletter, busy }) => {
    const blogDate = new Date(date);
    const published = status === 'published';

    return (
        <tr className='border-b bg-white'>
            <th scope='row' className='items-center gap-3 hidden sm:flex px-6 py-4 font-medium text-gray-900 whitespace-nowrap'>
                <Image src={authorImg ? authorImg : assets.profile_icon} alt='author' width={40} height={40} />
                <p>{author}</p>
            </th>
            <td className='px-6 py-4'>
                {/* Admins can open drafts too, to preview them. */}
                <Link href={`/blogs/${slug}`} target='_blank' className='hover:underline'>
                    {title ? title : "No title"}
                </Link>
            </td>
            <td className='px-6 py-4 whitespace-nowrap'>
                {blogDate.toDateString()}
            </td>
            <td className='px-6 py-4'>
                <div className='flex flex-col items-start gap-2'>
                    <StatusBadge status={status} />
                    <button
                        type='button'
                        onClick={() => toggleStatus(mongoId, published ? 'draft' : 'published')}
                        disabled={busy}
                        className='text-xs underline text-gray-700 hover:text-black cursor-pointer disabled:opacity-50 disabled:cursor-wait'
                    >
                        {published ? 'Unpublish' : 'Publish'}
                    </button>
                    {newsletterSentAt ? (
                        <span className='text-xs text-gray-500 whitespace-nowrap' title='This post was emailed to subscribers'>
                            Emailed {new Date(newsletterSentAt).toLocaleDateString()}
                        </span>
                    ) : published && (
                        <button
                            type='button'
                            onClick={() => sendNewsletter(mongoId, title)}
                            disabled={busy}
                            className='text-xs underline text-blue-700 hover:text-blue-900 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-wait'
                        >
                            Email subscribers
                        </button>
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
                        onClick={() => deleteBlog(mongoId)}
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
