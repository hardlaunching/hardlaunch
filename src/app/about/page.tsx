import type { Metadata } from "next";
import { SITE_OPEN_GRAPH } from "../../lib/meta";
import { AboutPage } from "../../views/About";

export const metadata: Metadata = { title: "About", openGraph: { ...SITE_OPEN_GRAPH, title: "About — Hard Launch", url: "/about" } };

export default function About() {
  return <AboutPage />;
}
