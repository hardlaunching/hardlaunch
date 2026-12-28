import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Shell } from "../components/Shell";
import { INTRO_BOOT_SCRIPT } from "../lib/intro";
import { SITE_OPEN_GRAPH, SITE_TWITTER } from "../lib/meta";
import { SanityLive } from "../sanity/live";
import "../styles.css";
import "../views/pages.css";

const DESCRIPTION =
  "Hard Launch gets the world rooting for you through videos, design, sites, events, marketing, and whatever else it takes.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.hardlaunch.company"),
  title: { default: "Hard Launch", template: "%s | Hard Launch" },
  description: DESCRIPTION,
  openGraph: {
    ...SITE_OPEN_GRAPH,
    type: "website",
    url: "/",
    title: "Hard Launch",
    description: DESCRIPTION,
  },
  twitter: SITE_TWITTER,
};

// Colors the browser's top bar on phones; the bottom bar follows the page background.
export const viewport: Viewport = { themeColor: "#00aeff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The boot script below, the intro, the riso look and page changes all set
    // attributes on <html> before React gets to it.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT }} />
        {/* The one font every page's first screen uses, fetched ahead of the images. */}
        <link rel="preload" href="/fonts/Allo-Regular.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <Shell>{children}</Shell>
        {/* Keeps content fetched through sanityFetch live as it is published. */}
        <SanityLive />
      </body>
    </html>
  );
}
