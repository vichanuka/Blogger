'use client'

import { assets } from "@/Assets/assets";
import { SITE_NAME } from "@/lib/site";
import Image from "next/image";
import Link from "next/link";
import React, { useState } from "react";
import { toast } from "react-toastify";
import SearchForm from "./SearchForm";

/** "Subscribe" button that jumps to the newsletter form on the home page. Used on every public page. */
export const SubscribeCta = () => (
  <Link
    href="/#subscribe"
    className="flex items-center gap-2 font-medium py-1 px-3 sm:py-3 sm:px-6 border border-solid border-black bg-white shadow-[-7px_7px_0px_#000000]"
  >
    Subscribe <Image src={assets.arrow} alt="" />
  </Link>
);

const Header = () => {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmitHandler = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const formData = new FormData();
    formData.append('email', email);
    try {
      const response = await fetch('/api/email', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || data.error || 'Unable to subscribe');
      }

      toast.success(data.message);
      setEmail("");
    } catch (error) {
      toast.error(error.message || 'Unable to subscribe');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <header className="py-5 px-5 md:px-12 lg:px-28">
      <div className="flex justify-between items-center gap-4">
        <Link href="/">
          <Image
            src={assets.logo}
            alt={`${SITE_NAME} home`}
            width={180}
            className="w-[130px] sm:w-auto"
            priority
          />
        </Link>
        <div className="flex items-center gap-4 sm:gap-6">
          <SearchForm className="hidden md:flex w-64" />
          <SubscribeCta />
        </div>
      </div>
      {/* On small screens the search box gets its own row. */}
      <SearchForm className="md:hidden mt-5" />
      <div className="text-center my-8">
        <h1 className="text-3xl sm:text-5xl font-medium">Latest Blogs</h1>
        <p className="mt-10 max-w-[740px] m-auto text-xs sm:text-base">
          Practical ideas on technology, startups and everyday living: lessons learned, honest
          stories and step-by-step guides. Subscribe and get every new post in your inbox.
        </p>
        <form
          id="subscribe"
          onSubmit={onSubmitHandler}
          className="flex justify-between max-w-[500px] scale-75 sm:scale-100 mx-auto mt-10 scroll-mt-24
        border border-black shadow-[-7px_7px_0px_#000000]"
        >
          <input
            onChange={(e) => setEmail(e.target.value)}
            value={email}
            type="email"
            required
            aria-label="Email address"
            placeholder="Enter your email"
            className="pl-4 outline-none flex-1 min-w-0"
          />
          <button
            type="submit"
            disabled={submitting}
            className="border-l border-black py-4 px-4 sm:px-8 active:bg-gray-600 active:text-white disabled:opacity-60 disabled:cursor-wait"
          >
            {submitting ? 'Subscribing…' : 'Subscribe'}
          </button>
        </form>
      </div>
    </header>
  );
};

export default Header;
