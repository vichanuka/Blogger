# Blogger

A modern blog application built with Next.js and MongoDB. It includes a public blog listing, individual blog detail pages, and an admin area for adding and deleting posts.

## Features

- Responsive blog homepage with featured blog cards
- Single post pages for reading full articles
- Admin dashboard for creating blog entries
- Blog image upload support
- MongoDB-backed content storage
- Tailwind-based styling

## Tech Stack

- Next.js 16
- React 19
- MongoDB with Mongoose
- Tailwind CSS
- Axios for client-side API calls

## Prerequisites

- Node.js 18+
- npm
- MongoDB instance running locally or remotely

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a `.env.local` file in the project root:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/blogger
JWT_SECRET=<at least 32 random characters>
IMAGEKIT_PUBLIC_KEY=...
IMAGEKIT_PRIVATE_KEY=...
IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/<your-id>
# Public address of the site, used in the sitemap, canonical URLs and share links.
# Required in production; defaults to http://localhost:3000.
NEXT_PUBLIC_SITE_URL=https://your-domain.com
# Newsletter email (https://www.brevo.com, free plan: 300 emails/day). Without a key in
# development, emails are printed to the server console instead of sent. Required in production.
BREVO_API_KEY=xkeysib-...
EMAIL_FROM="Blogger <you@gmail.com>"   # must be a verified sender in Brevo (no domain needed)
# Optional: separate secret for unsubscribe/confirm links (defaults to one derived from JWT_SECRET)
NEWSLETTER_SECRET=<long random value>
# Optional: enables /api/cron/publish-scheduled for exact timing of scheduled posts (see below)
CRON_SECRET=<long random value>
```

   Create the first admin account with `npm run create-admin`, then add at least one author
   under **Authors** in the admin before writing posts.

3. Start the development server:

```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```text
blogger/
├── app/
│   ├── admin/
│   ├── api/
│   ├── blogs/
│   ├── globals.css
│   ├── layout.js
│   └── page.js
├── Components/
├── lib/
├── public/
├── .env.local
├── package.json
├── README.md
└── next.config.mjs
```

## Main Routes

- `/` — homepage listing published posts
- `/blogs/[slug]` — a single post with reading time, tags, related posts and previous/next links (old `/blogs/<id>` links redirect here)
- `/category/[name]` — posts in a category, e.g. `/category/technology`
- `/tag/[tag]` — posts with a tag, e.g. `/tag/web-design`
- `/search?q=...` — full-text search over titles, tags and post content
- `/author/[slug]` — an author's bio and posts, e.g. `/author/jane-doe`
- `/feed.xml` — RSS feed of the 20 newest posts
- `/admin` — dashboard: post and subscriber counts, scheduled posts, recent edits, newsletter stats
- `/admin/addBlog` — create a new blog post (save as draft, publish, or schedule)
- `/admin/blogList` — manage posts: search, filter by status/category/author, sort, publish, schedule, delete
- `/admin/authors` — add, edit and delete authors
- `/admin/subscription` — newsletter subscribers: search, filter by status, export CSV
- `/newsletter/unsubscribe?token=...` — unsubscribe page linked from every newsletter email
- `/sitemap.xml`, `/robots.txt` — generated for search engines

## API

The app exposes blog endpoints under `app/api/blog/route.js`:

- `GET /api/blog` — published posts (`page`, `limit`, `category`, `tag`, `author`, `q`); with `all=1` (admin) also drafts and scheduled posts, plus `status` and `sort`
- `GET /api/blog?id=<id>` / `?slug=<slug>` — a single post
- `POST /api/blog` — create a post (FormData with `author_id`, `status` and, for `scheduled`, `publish_at`)
- `PUT /api/blog?id=<id>` — edit a post; `PATCH /api/blog?id=<id>` — change its status
- `DELETE /api/blog?id=<id>` — delete a post

Other admin endpoints: `/api/authors` (authors), `/api/admin/stats` (dashboard), `/api/email` (subscribers).

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run create-admin     # create an admin account
npm run migrate-blogs    # bring old posts up to the current schema (incl. authors) and build indexes
npm run migrate-subscribers  # one-time: give old subscribers a status, remove duplicates, build indexes
npm run migrate-images   # one-time: move old thumbnails from public/ to ImageKit (--dry-run to preview)
```

## Newsletter

- Sign-up is double opt-in: the form sends a confirmation email, and only confirmed addresses get the newsletter. Sign-ups are limited to 5 per hour per IP.
- To email a post, open **Blog Lists** in the admin and click **Email subscribers** on a published post. Each post can be emailed once.
- Every email has an unsubscribe link plus `List-Unsubscribe` headers, so email apps can show their own unsubscribe button.

## Scheduling posts

- In the post editor, pick a date and time under **Or publish later** and click **Schedule**. The time
  is in your browser's time zone. Scheduled posts are hidden from readers until then; admins can
  preview them.
- There is no background timer: a scheduled post goes live on the first visit to the site after its
  time (the visitor who triggers it still sees the old page; the next request has the post). On a
  quiet site, call `/api/cron/publish-scheduled` every few minutes with the header
  `Authorization: Bearer <CRON_SECRET>` for exact timing, e.g. from Vercel Cron, GitHub Actions or
  cron-job.org. The endpoint returns 404 until `CRON_SECRET` is set.
- When a scheduled post goes live its date becomes the scheduled time. Scheduled posts aren't emailed
  automatically; use **Email subscribers** once it's live.

## Authors

- Every post has an author from **Authors** in the admin (name, photo, short bio). The bio appears
  under each post and on the author's page at `/author/<slug>`.
- Renaming an author or changing their photo updates all of their posts. An author with posts can't
  be deleted.
- `npm run migrate-blogs` creates authors for posts written before authors existed, one per author name.

## Drafts are kept while you type

The post editor keeps unsaved changes in your browser (localStorage) and offers to restore them if
the page is closed or reloaded before saving. The thumbnail can't be kept that way. The copy is
only on that device and is removed once the post is saved.

## Notes

- Uploaded blog images are stored in ImageKit.
- Site name, description and social profile links are set in `lib/site.js`; blog categories in `lib/categories.js`.
- The database connection is configured in `lib/config/db.js`.
- Blog data schema is defined in `lib/models/BlogModels.js`, authors in `lib/models/AuthorModel.js`.

## License

This project is for educational/demo purposes.
