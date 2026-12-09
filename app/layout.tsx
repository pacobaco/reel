import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Source_Sans_3 } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Analytics } from "@vercel/analytics/next";

const display = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display-face" });
const ui = Source_Sans_3({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-source" });

const title = "Reel — learn Irish traditional tunes by ear, phrase by phrase";
const description =
  "Learn jigs, reels, hornpipes and slow airs the traditional way: hear a phrase, play it back. Tin whistle, fiddle or flute, swing and tempo control, ear mode, mic checking and D-whistle fingerings. Part of Schola Saga by Saga Dog Labs.";

export const metadata: Metadata = {
  metadataBase: new URL("https://reel.sagadoglabs.com"),
  title,
  description,
  openGraph: {
    type: "website",
    siteName: "Reel",
    url: "/",
    title,
    description,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Reel — Irish tunes by ear, phrase by phrase · reel.sagadoglabs.com" }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};

export const viewport: Viewport = { themeColor: "#0f2a1e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable}`}>
      <body>
        <SiteHeader />
        {children}
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
