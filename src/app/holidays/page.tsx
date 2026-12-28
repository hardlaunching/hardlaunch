import type { Metadata } from "next";
import { HolidayLoader } from "../../holiday/HolidayLoader";
import { SITE_OPEN_GRAPH, SITE_TWITTER } from "../../lib/meta";

const TITLE = "Happy holidays from Hard Launch";
const DESCRIPTION =
  "Thank you for rooting for us this year. Pull the bow to unwrap a small holiday gift from Hard Launch.";
const IMAGE = "/holiday/og.png";

// Not linked from anywhere on the site. /holiday redirects here (next.config.ts),
// and Shell.tsx leaves the site's own sky, logo and menu off it.
export const metadata: Metadata = {
  title: { absolute: "Happy Holidays from Hard Launch" },
  description: DESCRIPTION,
  openGraph: {
    ...SITE_OPEN_GRAPH,
    type: "website",
    url: "/holidays",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: IMAGE, width: 1200, height: 630, type: "image/png" }],
  },
  twitter: { ...SITE_TWITTER, title: TITLE, description: DESCRIPTION, images: [IMAGE] },
};

export default function HolidaysPage() {
  return <HolidayLoader />;
}
