import {defineQuery} from "next-sanity";

export const POSTS_QUERY = defineQuery(`
  *[_type == "post" && defined(slug.current)] | order(publishedAt desc) {
    _id,
    title,
    "slug": slug.current,
    dek,
    cover,
    category,
    publishedAt,
    author,
    readingMinutes
  }
`);

// The post at the top of the blog, if one is picked in the Studio, and the line
// there while there are no posts.
export const BLOG_PAGE_QUERY = defineQuery(`
  *[_id == "blogPage"][0]{
    "spotlight": spotlight._ref,
    emptyLine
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
    cover,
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

// A video's light versions, made by the Studio's scripts/optimize-videos.ts. Null
// until it has run, or once the video they were made from has been replaced.
const VIDEO_FIELDS = `
  "videoUrl": video.asset->url,
  "light": select(optimized.source == video.asset._ref => optimized{
    width,
    height,
    "clipUrl": clip.asset->url,
    "fullUrl": full.asset->url,
    still
  })
`;

const PIECE_FIELDS = `
  _key,
  _type,
  kind,
  caption,
  image,
  pages,
  poster,
  ${VIDEO_FIELDS}
`;

const COMPANY_FIELDS = `
  "id": slug.current,
  name,
  year,
  color,
  palette
`;

// A card's own list, in its order. A piece is a company and the _key of one item
// in its media.
const CHOSEN_FIELDS = `
  "company": project->{${COMPANY_FIELDS}},
  "work": project->media[_key == ^.piece][0]{${PIECE_FIELDS}}
`;

// The landing page's cards: each one's list from the Studio, and the featured
// companies' work, newest first, for the cards without one.
export const SHOWCASE_QUERY = defineQuery(`{
  "chosen": *[_id == "landingPage"][0]{
    "site": site[]{${CHOSEN_FIELDS}},
    "video": video[]{${CHOSEN_FIELDS}},
    "zine": zine[]{${CHOSEN_FIELDS}},
    "polaroid": polaroid[]{${CHOSEN_FIELDS}},
    "video2": video2[]{${CHOSEN_FIELDS}}
  },
  "featured": *[_type == "project" && featured == true && defined(slug.current)] | order(launchDate desc, name asc) {
    ${COMPANY_FIELDS},
    "media": media[defined(kind)]{${PIECE_FIELDS}}
  }
}`);

const TAGLINE_FIELDS = `
  _key,
  kind,
  caption,
  image
`;

// The images around the landing page's tagline: a list for each word, in the
// Studio's order.
export const TAGLINE_ASSETS_QUERY = defineQuery(`
  *[_id == "landingPage"][0].tagline{
    videos[]{${TAGLINE_FIELDS}},
    design[]{${TAGLINE_FIELDS}},
    sites[]{${TAGLINE_FIELDS}},
    events[]{${TAGLINE_FIELDS}},
    marketing[]{${TAGLINE_FIELDS}}
  }
`);

// The launch directory, newest first: every company with a launch date and a logo.
export const LAUNCHES_QUERY = defineQuery(`
  *[_type == "project" && defined(slug.current) && defined(launchDate) && defined(logo.asset)]
    | order(launchDate desc, name asc) {
    "id": slug.current,
    name,
    launchDate,
    color,
    logoWidth,
    "logoUrl": logo.asset->url,
    "logoRatio": logo.asset->metadata.dimensions.aspectRatio,
    industry,
    founder,
    blurb,
    backers,
    launchUrl,
    website,
    media[]{
      _type,
      caption,
      image,
      pages,
      ${VIDEO_FIELDS}
    }
  }
`);

// The about page's text, a paragraph to a line.
export const MANIFESTO_QUERY = defineQuery(`
  *[_id == "aboutPage"][0].manifesto
`);

// The about page's team, in the Studio's order, without anyone hidden there.
export const TEAM_QUERY = defineQuery(`
  *[_id == "aboutPage"][0].team[defined(name) && hidden != true] {
    _key,
    name,
    avatar,
    roles,
    bio,
    likes,
    tint,
    pastel,
    photo
  }
`);
