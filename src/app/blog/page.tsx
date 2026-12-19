import type { Metadata } from "next";
import { SITE_OPEN_GRAPH } from "../../lib/meta";
import { sanityFetch } from "../../sanity/live";
import { POSTS_QUERY } from "../../sanity/queries";
import { BlogIndex } from "../../views/Blog";

export const metadata: Metadata = { title: "Blog", openGraph: { ...SITE_OPEN_GRAPH, title: "Blog — Hard Launch", url: "/blog" } };

export default async function Blog() {
  const { data: posts } = await sanityFetch({
    query: POSTS_QUERY,
    // stega: false keeps the clean TypeGen types. Drop this (and
    // stegaClean the category before comparing it) once Visual Editing
    // is turned on with SANITY_API_READ_TOKEN.
    stega: false,
  });
  return <BlogIndex posts={posts} />;
}
