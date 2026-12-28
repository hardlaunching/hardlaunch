import type { Metadata } from "next";
import { SITE_OPEN_GRAPH } from "../../lib/meta";
import { sanityFetch } from "../../sanity/live";
import { toPostCover } from "../../sanity/postCover";
import { BLOG_PAGE_QUERY, POSTS_QUERY } from "../../sanity/queries";
import { BlogIndex } from "../../views/Blog";

export const metadata: Metadata = { title: { absolute: "Hard Launch Editorial" }, openGraph: { ...SITE_OPEN_GRAPH, title: "Hard Launch Editorial", url: "/blog" } };

// stega: false keeps the clean TypeGen types. Drop this (and stegaClean the
// category before comparing it) once Visual Editing is turned on with
// SANITY_API_READ_TOKEN.
export default async function Blog() {
  const [{ data }, { data: page }] = await Promise.all([
    sanityFetch({ query: POSTS_QUERY, stega: false }),
    sanityFetch({ query: BLOG_PAGE_QUERY, stega: false }),
  ]);
  const posts = data.map((post) => ({ ...post, cover: toPostCover(post.cover) }));
  return (
    <BlogIndex
      posts={posts}
      spotlight={posts.find((post) => post._id === page?.spotlight) ?? posts[0]}
      emptyLine={page?.emptyLine ?? undefined}
    />
  );
}
