import Link from "next/link";

export const metadata = {
  title: "Page not found",
  robots: { index: false },
};

// Shown for unknown URLs and whenever a page calls notFound() (e.g. a missing or unpublished post).
export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="text-muted">This page doesn&apos;t exist, or the post isn&apos;t published yet.</p>
      <Link href="/" className="border border-ink rounded-full px-6 py-2.5 font-semibold bg-accent shadow-hard-sm transition hover:-translate-y-0.5 hover:shadow-hard">
        Back to home
      </Link>
    </main>
  );
}
