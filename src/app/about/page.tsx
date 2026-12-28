import type { Metadata } from "next";
import { ABOUT_TEXT } from "../../data/about";
import { SITE_OPEN_GRAPH } from "../../lib/meta";
import { sanityFetch } from "../../sanity/live";
import { MANIFESTO_QUERY, TEAM_QUERY } from "../../sanity/queries";
import { toTeam } from "../../sanity/team";
import { AboutPage } from "../../views/About";

const DESCRIPTION =
  "Hard Launch works alongside founders to plan and run launches, from the story and film to the brand, website, and events that bring it all together.";

export const metadata: Metadata = {
  title: { absolute: "About Hard Launch" },
  description: DESCRIPTION,
  openGraph: { ...SITE_OPEN_GRAPH, title: "About Hard Launch", description: DESCRIPTION, url: "/about" },
};

export default async function About() {
  // stega: false for clean values, as on the blog (app/blog/page.tsx).
  const [{ data: team }, { data: manifesto }] = await Promise.all([
    sanityFetch({ query: TEAM_QUERY, stega: false }),
    sanityFetch({ query: MANIFESTO_QUERY, stega: false }),
  ]);
  const text = (manifesto ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
  return <AboutPage text={text.length ? text : ABOUT_TEXT} team={toTeam(team)} />;
}
