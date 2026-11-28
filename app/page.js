import BlogList from "@/Components/BlogList";
import Footer from "@/Components/Footer";
import FeaturedPost from "@/Components/FeaturedPost";
import Header from "@/Components/Header";
import { ToastContainer } from "react-toastify";
import { DEFAULT_PAGE_SIZE, getPublishedBlogPage } from "@/lib/blogs";

// Server component: the first page of posts is loaded here and sent as HTML, so readers and
// search engines see the posts straight away. BlogList (client) takes over for the category
// filter and "Load more". The data is cached and refreshed whenever a post changes.
export default async function Home() {
  const initialPage = await getPublishedBlogPage({ page: 1, limit: DEFAULT_PAGE_SIZE });
  const featured = initialPage.blogs[0] ?? null; // the newest post

  return (
    <>
      <ToastContainer theme="dark" />
      <Header />
      {featured && (
        <section aria-label="Latest post" className="px-5 mb-16">
          <div className="max-w-6xl mx-auto">
            <FeaturedPost blog={featured} />
          </div>
        </section>
      )}
      <BlogList initialPage={initialPage} featuredId={featured?._id ?? null} />
      <Footer />
    </>
  );
}
