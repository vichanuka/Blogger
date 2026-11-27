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
# Newsletter email (https://resend.com). Without a key in development, emails are printed
# to the server console instead of sent. Required in production.
RESEND_API_KEY=re_...
EMAIL_FROM="Blogger <newsletter@your-domain.com>"   # domain must be verified in Resend
# Optional: separate secret for unsubscribe/confirm links (defaults to one derived from JWT_SECRET)
NEWSLETTER_SECRET=<long random value>
```

   Create the first admin account with `npm run create-admin`.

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
- `/feed.xml` — RSS feed of the 20 newest posts
- `/admin/addBlog` — create a new blog post
- `/admin/blogList` — manage, edit, publish and delete posts
- `/admin/subscription` — newsletter subscribers: search, filter by status, export CSV
- `/newsletter/unsubscribe?token=...` — unsubscribe page linked from every newsletter email
- `/sitemap.xml`, `/robots.txt` — generated for search engines

## API

The app exposes blog endpoints under `app/api/blog/route.js`:

- `GET /api/blog` — fetch all blogs
- `GET /api/blog?id=<id>` — fetch a single blog
- `POST /api/blog` — create a blog post with uploaded image
- `DELETE /api/blog?id=<id>` — delete a blog post

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run create-admin     # create an admin account
npm run migrate-blogs    # bring old posts up to the current schema and build indexes (incl. search)
npm run migrate-subscribers  # one-time: give old subscribers a status, remove duplicates, build indexes
npm run migrate-images   # one-time: move old thumbnails from public/ to ImageKit (--dry-run to preview)
```

## Newsletter

- Sign-up is double opt-in: the form sends a confirmation email, and only confirmed addresses get the newsletter. Sign-ups are limited to 5 per hour per IP.
- To email a post, open **Blog Lists** in the admin and click **Email subscribers** on a published post. Each post can be emailed once.
- Every email has an unsubscribe link plus `List-Unsubscribe` headers, so email apps can show their own unsubscribe button.

## Notes

- Uploaded blog images are stored in ImageKit.
- Site name, description and social profile links are set in `lib/site.js`; blog categories in `lib/categories.js`.
- The database connection is configured in `lib/config/db.js`.
- Blog data schema is defined in `lib/models/BlogModels.js`.

## License

This project is for educational/demo purposes.
