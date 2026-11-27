import Link from "next/link";
import Footer from "@/Components/Footer";
import TopBar from "@/Components/TopBar";

// /newsletter?status=...  Result page after a confirmation link or an unsubscribe.

export const metadata = {
  title: "Newsletter",
  robots: { index: false, follow: false },
};

const MESSAGES = {
  confirmed: {
    title: "You're subscribed!",
    body: "Thanks for confirming. New posts will arrive in your inbox.",
  },
  unsubscribed: {
    title: "You've been unsubscribed",
    body: "You won't receive any more emails from us. Changed your mind? You can subscribe again any time.",
    cta: { href: "/#subscribe", label: "Subscribe again" },
  },
  expired: {
    title: "This link has expired",
    body: "Confirmation links are valid for 7 days. Subscribe again and we'll send you a new one.",
    cta: { href: "/#subscribe", label: "Subscribe again" },
  },
  invalid: {
    title: "This link isn't valid",
    body: "It may be incomplete or out of date. Try copying the whole link from the email, or subscribe again.",
    cta: { href: "/#subscribe", label: "Subscribe" },
  },
  error: {
    title: "Something went wrong",
    body: "We couldn't complete that just now. Please try the link again in a few minutes.",
  },
};

export default async function NewsletterPage({ searchParams }) {
  const { status } = await searchParams;
  const message = MESSAGES[status] ?? MESSAGES.invalid;
  const cta = message.cta ?? { href: "/", label: "Read the latest posts" };

  return (
    <>
      <div className="py-5 px-5 md:px-12 lg:px-28">
        <TopBar />
      </div>
      <main className="flex-1 flex flex-col items-center justify-center text-center gap-4 px-5 py-24">
        <h1 className="text-3xl sm:text-4xl font-semibold">{message.title}</h1>
        <p className="text-gray-600 max-w-[520px]">{message.body}</p>
        <Link href={cta.href} className="mt-4 border border-black px-5 py-2 font-medium bg-white shadow-[-5px_5px_0px_#000000]">
          {cta.label}
        </Link>
      </main>
      <Footer />
    </>
  );
}
