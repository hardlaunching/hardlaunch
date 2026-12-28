import type { Metadata } from "next";
import { SITE_OPEN_GRAPH } from "../../lib/meta";
import { sanityFetch } from "../../sanity/live";
import { TEAM_QUERY } from "../../sanity/queries";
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
  const { data: team } = await sanityFetch({ query: TEAM_QUERY, stega: false });
  return <AboutPage team={toTeam(team)} />;
}
