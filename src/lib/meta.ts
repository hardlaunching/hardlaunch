import type { Metadata } from "next";

// Next replaces a parent's openGraph rather than merging it, so every page
// that sets its own starts from this.
export const SITE_OPEN_GRAPH = {
  siteName: "Hard Launch",
  images: [{ url: "/og.jpg", width: 1200, height: 630, type: "image/jpeg" }],
} satisfies Metadata["openGraph"];

// The same goes for twitter.
export const SITE_TWITTER = {
  card: "summary_large_image",
  images: ["/og.jpg"],
} satisfies Metadata["twitter"];
