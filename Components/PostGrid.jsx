import BlogItem from "./BlogItem";

/** Grid classes shared by every list of post cards (home page, categories, tags, search, related). */
export const POST_GRID_CLASS = "grid gap-8 sm:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto";

/** A grid of post cards, or `emptyMessage` when there are none. */
const PostGrid = ({ blogs, emptyMessage = "No posts yet." }) => {
  if (blogs.length === 0) {
    return <p className="text-center text-muted my-16">{emptyMessage}</p>;
  }
  return (
    <div className={`${POST_GRID_CLASS} mb-12`}>
      {blogs.map((item) => (
        <BlogItem
          key={item._id}
          slug={item.slug}
          image={item.image}
          title={item.title}
          excerpt={item.excerpt}
          category={item.category}
          date={item.date}
          readingMinutes={item.readingMinutes}
          author={item.author}
          authorImg={item.authorImg}
        />
      ))}
    </div>
  );
};

export default PostGrid;
