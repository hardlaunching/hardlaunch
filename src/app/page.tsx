import { preconnect } from "react-dom";
import { Hero } from "../components/Hero";
import { Launches } from "../components/Launches";
import { sanityFetch } from "../sanity/live";
import { toLaunches } from "../sanity/launches";
import { LAUNCHES_QUERY, SHOWCASE_QUERY, TAGLINE_ASSETS_QUERY } from "../sanity/queries";
import { toShowcase } from "../sanity/showcase";
import { toTaglineAssets } from "../sanity/taglineAssets";

export default async function HomePage() {
  preconnect("https://cdn.sanity.io"); // where the media is
  // stega: false for clean values, as on the blog (app/blog/page.tsx).
  const [{ data: tagline }, { data: companies }, { data: showcase }] = await Promise.all([
    sanityFetch({ query: TAGLINE_ASSETS_QUERY, stega: false }),
    sanityFetch({ query: LAUNCHES_QUERY, stega: false }),
    sanityFetch({ query: SHOWCASE_QUERY, stega: false }),
  ]);
  const launches = toLaunches(companies);
  return (
    <>
      <Hero taglineAssets={toTaglineAssets(tagline)} showcase={toShowcase(showcase)} />
      {/* Keyed so a company added or moved in the Studio restarts the list, whose
          animations keep track of its rows by position. */}
      <Launches key={launches.map(({ id }) => id).join()} launches={launches} />
    </>
  );
}
