import type { Metadata } from "next";
import { SITE_OPEN_GRAPH, SITE_TWITTER } from "../../../lib/meta";
import { sanityFetch } from "../../../sanity/live";
import { toPostCover } from "../../../sanity/postCover";
import { POST_QUERY, POST_SLUGS_QUERY } from "../../../sanity/queries";
import { BlogPost } from "../../../views/Blog";
import { Missing } from "../../../views/Missing";

type Props = { params: Promise<{ slug: string }> };

// Known posts are built ahead of time; anything published after the last build
// still renders on demand, so a new post doesn't 404 until the next deploy.
export const dynamicParams = true;

export async function generateStaticParams() {
  const { data: slugs } = await sanityFetch({
    query: POST_SLUGS_QUERY,
    perspective: "published",
    stega: false,
  });
  return slugs.map((slug) => ({ slug }));
}

// Each post shares as itself: its own title and summary in link previews.
// stega: false keeps Visual Editing's invisible characters out of <head>.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data: post } = await sanityFetch({ query: POST_QUERY, params: { slug }, stega: false });
  if (!post) return { title: "Page not found" };
  return {
    title: post.title ?? undefined,
    description: post.dek ?? undefined,
    openGraph: {
      ...SITE_OPEN_GRAPH,
      type: "article",
      url: `/blog/${post.slug}`,
      title: post.title ?? undefined,
      description: post.dek ?? undefined,
      publishedTime: post.publishedAt ?? undefined,
      authors: post.author ? [post.author] : undefined,
    },
    twitter: { ...SITE_TWITTER, title: post.title ?? undefined, description: post.dek ?? undefined },
  };
}

export default async function Post({ params }: Props) {
  const { slug } = await params;
  const { data: post } = await sanityFetch({
    query: POST_QUERY,
    params: { slug },
    // stega: false keeps the clean TypeGen types. Drop this (and
    // stegaClean the category before comparing it) once Visual Editing
    // is turned on with SANITY_API_READ_TOKEN.
    stega: false,
  });
  if (!post) return <Missing />;
  return <BlogPost post={{ ...post, cover: toPostCover(post.cover) }} />;
}
