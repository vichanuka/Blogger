import { Outfit } from "next/font/google";
import "./globals.css";
import { RSS_ALTERNATE_TYPES, SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from "@/lib/site";

/*const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});*/

const outfit = Outfit({subsets: ['latin'], weight:["400","500","600","700"]})


export const metadata = {
  // Lets pages use relative URLs (e.g. "/blogs/my-post") in canonical and Open Graph fields.
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  // Lets feed readers find the RSS feed from any page.
  alternates: {
    types: RSS_ALTERNATE_TYPES,
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${outfit.className} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink">{children}</body>
    </html>
  );
}
