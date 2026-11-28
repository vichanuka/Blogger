import Link from "next/link";
import Footer from "@/Components/Footer";
import TopBar from "@/Components/TopBar";
import { TOKEN_PURPOSES, verifyToken } from "@/lib/email/tokens";

// /newsletter/unsubscribe?token=...  (the "Unsubscribe" link in every newsletter email)
// Opening the page changes nothing; the button does. Otherwise the link scanners many mail
// services run on incoming email would unsubscribe people without them asking.

export const metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
};

export default async function UnsubscribePage({ searchParams }) {
  const { token = "" } = await searchParams;
  const tokenValue = Array.isArray(token) ? token[0] : token;
  const valid = !verifyToken(TOKEN_PURPOSES.unsubscribe, tokenValue).error;

  return (
    <>
      <div className="pt-5 px-5">
        <TopBar />
      </div>
      <main className="flex-1 flex flex-col items-center justify-center text-center gap-4 px-5 py-24">
        {valid ? (
          <>
            <h1 className="text-3xl sm:text-4xl font-semibold">Unsubscribe from the newsletter?</h1>
            <p className="text-muted max-w-[520px]">You&apos;ll stop receiving emails about new posts.</p>
            <form method="post" action={`/api/email/unsubscribe?token=${encodeURIComponent(tokenValue)}`} className="mt-4">
              <button type="submit" className="border border-ink rounded-full px-6 py-2.5 font-semibold bg-ink text-paper shadow-hard-sm transition hover:bg-accent hover:text-ink cursor-pointer">
                Unsubscribe
              </button>
            </form>
            <Link href="/" className="text-sm underline text-muted mt-2">No, keep me subscribed</Link>
          </>
        ) : (
          <>
            <h1 className="text-3xl sm:text-4xl font-semibold">This link isn&apos;t valid</h1>
            <p className="text-muted max-w-[520px]">
              Try copying the whole link from the email, or use the unsubscribe link in a more recent one.
            </p>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
