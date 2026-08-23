import type { Metadata } from "next";
import { SITE } from "@/lib/site.ts";
import { Newsreader, IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import Script from "next/script";
import SearchBox from "@/components/SearchBox.tsx";
import AccountMenu from "@/components/AccountMenu.tsx";
import "./globals.css";

/*
  Two voices. Newsreader carries the argument — these lessons are long-form
  technical prose and deserve a reading face. Plex Mono is the machine speaking:
  every label, readout, config key and axis. Nothing is set in a neutral UI sans,
  because nothing on this site is neutral UI.
*/
const body = Newsreader({
  subsets: ["latin"],
  display: "swap",
  variable: "--body",
  axes: ["opsz"],
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600"],
  variable: "--mono",
});

/**
 * Absolute base for canonicals, Open Graph and the sitemap. Without it Next
 * emits relative URLs, which crawlers and link unfurlers both mishandle.
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Google Analytics measurement id. Empty string disables the tag entirely. */
const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "G-MRMD027BDD";

const DESCRIPTION =
  "AI amplifies whatever understanding you bring to it. Interactive simulations of the mechanisms engineers get wrong in production — Spark shuffle, Kafka rebalancing, Postgres MVCC, agent security — so what you bring is deep. Free to read.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "DeepConcepts — engineering internals you can operate",
    template: "%s — DeepConcepts",
  },
  description: DESCRIPTION,
  applicationName: "DeepConcepts",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "DeepConcepts",
    title: "DeepConcepts — engineering internals you can operate",
    description: DESCRIPTION,
    url: "/",
    locale: "en",
  },
  twitter: {
    card: "summary_large_image",
    title: "DeepConcepts — engineering internals you can operate",
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${body.variable} ${mono.variable}`}>
      <body>
        <header className="masthead">
          <div className="shell masthead-inner">
            <Link href="/" className="wordmark">
              Deep<span>Concepts</span>
            </Link>
            <SearchBox />
            <nav className="nav">
              <Link href="/concepts">Concepts</Link>
              <Link href="/graph">Reading order</Link>
              <Link href="/about">About</Link>
              <a href={SITE.github} rel="me noopener" target="_blank">
                GitHub
              </a>
              <a href={SITE.linkedin} rel="me noopener" target="_blank">
                LinkedIn
              </a>
              <AccountMenu />
            </nav>
          </div>
        </header>

        <main>{children}</main>

        <footer className="footer shell">
          <span>
            {SITE.name} — mechanisms, not metaphors. Free to read, all of it.
            Made by{" "}
            <a href={SITE.authorUrl} rel="me noopener" target="_blank">
              {SITE.author}
            </a>
            .
          </span>
          <span>
            <Link href="/concepts">All concepts</Link> ·{" "}
            <Link href="/graph">Reading order</Link> ·{" "}
            <Link href="/about">About</Link> ·{" "}
            <a href={SITE.github} rel="me noopener" target="_blank">
              GitHub
            </a>{" "}
            ·{" "}
            <a href={SITE.linkedin} rel="me noopener" target="_blank">
              LinkedIn
            </a>
          </span>
        </footer>
        {GA_ID ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
              strategy="afterInteractive"
            />
            <Script id="ga" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');`}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
