'use client'
import React, { useState, useEffect, useRef } from 'react'
import BlogItem from './BlogItem'
import { POST_GRID_CLASS } from './PostGrid'
import axios from 'axios';
import { BLOG_CATEGORIES } from '@/lib/categories';

const CATEGORIES = ['All', ...BLOG_CATEGORIES];
const PAGE_SIZE = 9;

const fetchPage = async (category, page) => {
    const response = await axios.get('/api/blog', {
        params: { page, limit: PAGE_SIZE, ...(category !== 'All' && { category }) },
    });
    return response.data; // { blogs, page, totalPages, total }
};

/**
 * initialPage  first page of "All" posts, rendered on the server ({ blogs, page, totalPages }).
 *              When given, the list shows it immediately instead of fetching on load.
 * featuredId   id of the post shown above the list (FeaturedPost); left out of "All" so it
 *              doesn't appear twice. Category views still include it.
 */
const BlogList = ({ initialPage = null, featuredId = null }) => {
    const [menu, setMenu] = useState('All');
    const [blogs, setBlogs] = useState(initialPage?.blogs ?? []);
    const [page, setPage] = useState(initialPage?.page ?? 1);
    const [totalPages, setTotalPages] = useState(initialPage?.totalPages ?? 1);
    // Category the list currently shows (null = nothing loaded yet).
    const [loadedCategory, setLoadedCategory] = useState(initialPage ? 'All' : null);
    // The server already sent the first "All" page, so the first effect run has nothing to fetch.
    const skipInitialFetch = useRef(Boolean(initialPage));
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState(false);

    // Load the first page whenever the category changes. The server does the filtering.
    useEffect(() => {
        if (skipInitialFetch.current) {
            skipInitialFetch.current = false;
            return;
        }
        let cancelled = false; // ignore a slow response if the user already switched category
        fetchPage(menu, 1)
            .then((data) => {
                if (cancelled) return;
                setBlogs(data.blogs);
                setPage(data.page);
                setTotalPages(data.totalPages);
                setLoadedCategory(menu);
                setError(false);
            })
            .catch((err) => {
                if (cancelled) return;
                console.error('Error fetching blogs:', err);
                setLoadedCategory(menu);
                setError(true);
            });
        return () => { cancelled = true; };
    }, [menu]);

    const loadMore = async () => {
        if (loadingMore) return;
        setLoadingMore(true);
        try {
            const data = await fetchPage(menu, page + 1);
            // Skip posts already shown, in case a new post shifted the pages in between.
            setBlogs((prev) => {
                const seen = new Set(prev.map((b) => b._id));
                return [...prev, ...data.blogs.filter((b) => !seen.has(b._id))];
            });
            setPage(data.page);
            setTotalPages(data.totalPages);
        } catch (err) {
            console.error('Error loading more blogs:', err);
        } finally {
            setLoadingMore(false);
        }
    };

    const loading = loadedCategory !== menu;
    const shown = menu === 'All' && featuredId ? blogs.filter((b) => b._id !== featuredId) : blogs;

    return (
        <section aria-labelledby='all-posts-heading' className='px-5'>
            <div className='max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-5 mt-4 mb-8 pb-5 border-b border-ink'>
                <h2 id='all-posts-heading' className='text-2xl sm:text-3xl font-semibold'>
                    {menu === 'All' ? 'More posts' : menu}
                </h2>
                <div className='flex flex-wrap gap-2' role='group' aria-label='Filter by category'>
                    {CATEGORIES.map((category) => (
                        <button
                            key={category}
                            type='button'
                            onClick={() => setMenu(category)}
                            aria-pressed={menu === category}
                            className={`border border-ink rounded-full px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                                menu === category ? 'bg-ink text-paper' : 'bg-white hover:bg-accent'
                            }`}
                        >
                            {category}
                        </button>
                    ))}
                </div>
            </div>

            <div className={`${POST_GRID_CLASS} mb-12 transition-opacity ${loading ? 'opacity-50' : ''}`}>
                {shown.map((item) => (
                    <BlogItem key={item._id} slug={item.slug} image={item.image} title={item.title} excerpt={item.excerpt} category={item.category} date={item.date} readingMinutes={item.readingMinutes} author={item.author} authorImg={item.authorImg} />
                ))}
            </div>

            {!loading && error && (
                <p className='text-center text-muted mb-16'>Couldn&apos;t load posts. Please refresh the page.</p>
            )}
            {!loading && !error && shown.length === 0 && (
                <p className='text-center text-muted mb-16'>
                    {menu === 'All' && blogs.length > 0 ? "That's the only post so far. More soon!" : 'No posts in this category yet.'}
                </p>
            )}

            {!loading && page < totalPages && (
                <div className='flex justify-center mb-16'>
                    <button
                        type='button'
                        onClick={loadMore}
                        disabled={loadingMore}
                        className='border border-ink rounded-full px-6 py-2.5 font-semibold bg-white shadow-hard-sm transition hover:bg-accent hover:-translate-y-0.5 hover:shadow-hard disabled:opacity-60 disabled:cursor-wait cursor-pointer'
                    >
                        {loadingMore ? 'Loading…' : 'Load more'}
                    </button>
                </div>
            )}
        </section>
    );
};

export default BlogList;
