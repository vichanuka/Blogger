'use client'
import { assets } from "@/Assets/assets";
import Footer from "@/Components/Footer";
import axios from "axios";
import Image from "next/image";
import Link from "next/link";
import React, { useEffect, useState } from "react";

// Renders one blog post, loaded by its slug. The server page (page.jsx) handles old id links first.
const BlogPostView = ({ slug }) => {
  const [data, setData] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    axios.get('/api/blog', { params: { slug } })
      .then((response) => { if (!cancelled) setData(response.data); })
      .catch((error) => {
        if (cancelled) return;
        // 404 = no such post, or a draft viewed by someone who is not an admin.
        const status = error.response?.status;
        if (status === 404 || status === 400) {
          setNotFound(true);
        } else {
          console.error("Error fetching blog data:", error);
        }
      });
    return () => { cancelled = true; };
  }, [slug]);

  // Must come after all hooks (React requires hooks to run in the same order every render).
  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-5 text-center">
        <h1 className="text-3xl font-semibold">Blog not found</h1>
        <p className="text-gray-600">This post doesn&apos;t exist or isn&apos;t published yet.</p>
        <Link href="/" className="border border-black px-5 py-2 font-medium shadow-[-5px_5px_0px_#000000]">Back to home</Link>
      </div>
    );
  }

return(data?<>
  <div className="bg-gray-200 py-5 px-5 md:px-12 lg:px-28">
    <div className="flex justify-between items-center">
      <Link href={'/'}>
      <Image src={assets.logo} alt="logo" width={180} height={50} className="w-[130px] sm:w-auto" />
      </Link>
      <button className="flex items-center gap-2 font-medium py-1 px-3 sm:py-3 sm:px-6 border border-black shadow-[-7px_7px_0px_#000000]">
        Get started<Image src={assets.arrow} alt="arrow icon" /></button>
    </div>
    <div className="text-center my-24">
      <h1 className="text-2xl sm:text-5xl font-semibold max-w-[700px] mx-auto">{data.title}</h1>
      <Image src={data.authorImg || data.author_img || assets.profile_icon} alt="" width={60} height={60} className="mx-auto mt-6 border border-white rounded-full"/>
      <p className="mt-1 pb-2 text-lg max-w-[740px] mx-auto">{data.author}</p>
    </div>
  </div>
  <div className="mx-5 max-w-[800px] md:mx-auto mt-[-100px] mb-10">
      {data.image && <Image src={data.image} alt="" width={1280} height={720} className="border-4 border-white"/>}
      <div className="blog-content" dangerouslySetInnerHTML={{__html:data.description}}></div>
      

      <div className="my-24">
        <p className="text-black font-semibold my-4">Share this article on social media</p>
        <div className="flex gap-3">
          <Image src={assets.facebook_icon} alt="" width={50}/>
          <Image src={assets.googleplus_icon} alt="" width={50}/>
          <Image src={assets.twitter_icon} alt="" width={50}/>
        </div>

      </div>


  </div>
  <Footer/>
  </>:<></>
);
}

export default BlogPostView
