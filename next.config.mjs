/** @type {import('next').NextConfig} */
const nextConfig = {
  // Builds a self-contained server in .next/standalone, used by the Dockerfile.
  output: "standalone",
  async redirects() {
    return [
      // The "add blog" page used to live at /admin/addProduct; keep old bookmarks working.
      { source: "/admin/addProduct", destination: "/admin/addBlog", permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ik.imagekit.io",
        pathname: "/**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
