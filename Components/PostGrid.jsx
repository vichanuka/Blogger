import BlogItem from "./BlogItem";

/** A grid of post cards, or `emptyMessage` when there are none. */
const PostGrid = ({ blogs, emptyMessage = "No posts yet." }) => {
  if (blogs.length === 0) {
    return <p className="text-center text-gray-500 my-16">{emptyMessage}</p>;
  }
  return (
    <div className="flex flex-wrap justify-around gap-1 gap-y-10 mb-10 xl:mx-24">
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
        />
      ))}
    </div>
  );
};

export default PostGrid;
