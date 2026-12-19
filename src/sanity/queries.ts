import {defineQuery} from "next-sanity";

export const POSTS_QUERY = defineQuery(`
  *[_type == "post" && defined(slug.current)] | order(publishedAt desc) {
    _id,
    title,
    "slug": slug.current,
    dek,
    category,
    publishedAt,
    author,
    readingMinutes
  }
`);

export const POST_SLUGS_QUERY = defineQuery(`
  *[_type == "post" && defined(slug.current)].slug.current
`);

// The post itself, plus the one after it in the index so the footer can link on.
export const POST_QUERY = defineQuery(`
  *[_type == "post" && slug.current == $slug][0] {
    _id,
    title,
    "slug": slug.current,
    dek,
    category,
    publishedAt,
    author,
    readingMinutes,
    body,
    "next": *[_type == "post" && defined(slug.current) && slug.current != $slug]
      | order(publishedAt desc)[0] {
        title,
        "slug": slug.current
      }
  }
`);

export const PROJECTS_QUERY = defineQuery(`
  *[_type == "project" && featured == true] | order(year desc, name asc) {
    _id,
    name,
    "slug": slug.current,
    year,
    palette,
    media[]{
      _key,
      _type,
      kind,
      caption,
      image,
      poster,
      "videoUrl": video.asset->url
    }
  }
`);
