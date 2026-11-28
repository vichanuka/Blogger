'use client'

import { assets } from "@/Assets/assets";
import Image from "next/image";
import Link from "next/link";
import React, { useState } from "react";
import { toast } from "react-toastify";
import SearchForm from "./SearchForm";
import SiteLogo from "./SiteLogo";

/** "Subscribe" button that jumps to the newsletter form on the home page. Used on every public page. */
export const SubscribeCta = () => (
  <Link
    href="/#subscribe"
    className="flex items-center gap-2 whitespace-nowrap font-semibold py-2 px-4 sm:py-2.5 sm:px-6 border border-ink rounded-full bg-white shadow-hard-sm transition hover:bg-accent hover:-translate-y-0.5 hover:shadow-hard"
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
    <header className="px-5 pt-5">
      <div className="max-w-6xl mx-auto flex justify-between items-center gap-4">
        <SiteLogo priority />
        <div className="flex items-center gap-4 sm:gap-6">
          <SearchForm className="hidden md:flex w-64" />
          <SubscribeCta />
        </div>
      </div>
      {/* On small screens the search box gets its own row. */}
      <SearchForm className="md:hidden mt-5" />

      <section className="max-w-6xl mx-auto grid lg:grid-cols-[1.3fr_1fr] gap-10 items-center py-12 sm:py-16">
        <div>
          <p className="inline-block text-xs font-bold uppercase tracking-widest border border-ink rounded-full px-3 py-1 bg-white">
            Technology · Startups · Lifestyle
          </p>
          <h1 className="mt-6 text-4xl sm:text-6xl font-semibold leading-[1.05] tracking-tight">
            Stories and ideas for{" "}
            <span className="relative isolate whitespace-nowrap">
              <span className="absolute inset-x-0 bottom-1 sm:bottom-2 h-3 sm:h-5 bg-accent -z-10" aria-hidden="true" />
              curious minds
            </span>
            .
          </h1>
          <p className="mt-6 max-w-[560px] text-base sm:text-lg text-muted">
            Practical ideas on technology, startups and everyday living: lessons learned, honest
            stories and step-by-step guides.
          </p>
        </div>

        <div className="bg-accent-soft border border-ink rounded-xl p-6 sm:p-8 shadow-hard">
          <h2 className="text-xl font-semibold">Get new posts by email</h2>
          <p className="mt-2 text-sm text-muted">
            One email when a new post goes up. We&apos;ll send a link to confirm your address first, and
            you can unsubscribe at any time.
          </p>
          <form id="subscribe" onSubmit={onSubmitHandler} className="mt-5 flex flex-col sm:flex-row gap-3 scroll-mt-24">
            <input
              onChange={(e) => setEmail(e.target.value)}
              value={email}
              type="email"
              required
              aria-label="Email address"
              placeholder="you@example.com"
              className="flex-1 min-w-0 border border-ink rounded-full bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-accent"
            />
            <button
              type="submit"
              disabled={submitting}
              className="border border-ink rounded-full bg-ink text-paper px-6 py-3 font-semibold transition-colors hover:bg-accent hover:text-ink disabled:opacity-60 disabled:cursor-wait"
            >
              {submitting ? 'Subscribing…' : 'Subscribe'}
            </button>
          </form>
        </div>
      </section>
    </header>
  );
};

export default Header;
