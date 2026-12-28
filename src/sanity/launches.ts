import type { LAUNCHES_QUERY_RESULT } from "../../sanity.types";
import { urlFor } from "./image";

export type Media = {
  kind: "image" | "video";
  src: string;
  alt: string;
  caption: string;
  aspect?: number; // width over height; for a video, only known once it's been optimized
  width?: number; // px, as served; likewise
  // A video's light versions, for its tile: a short clip and its first frame.
  clip?: string;
  still?: string;
};

export type Launch = {
  id: string;
  name: string;
  date: string; // "YYYY-MM-DD"
  color: string;
  logo: string;
  w: number; // the logo's size, in design px
  h: number;
  media: Media[]; // the open row's strip, in order; empty shows gray tiles
  type: string;
  founder: string;
  blurb: string;
  backers: string[];
  link?: string; // the launch post
  website?: string;
};

const LOGO_WIDTH = 30; // when the Studio doesn't set one
const COLOR = "#757575";
const IMAGE_WIDTH = 2000; // an image clicked open is about as wide as the page
const STILL_WIDTH = 960; // a video tile's first frame, as wide as its clip

// Stand-in copy for companies whose details aren't filled in yet.
const PLACEHOLDER = {
  type: "Consumer",
  founder: "Zain Javaid",
  blurb: (name: string) =>
    `${name} helps companies create task-specific models that beat foundation models at a fraction of the cost. ` +
    `Teams bring their own data, and ${name} handles the training, evaluation and deployment, so a model that fits ` +
    `the job is running in production within weeks instead of months.`,
  backers: ["a16z", "Audacious", "Abstract"],
};

// "Leonard & Richard & Steve", as typed in the Studio -> "Leonard, Richard, Steve"
const withCommas = (names: string) => names.split(/\s*&\s*/).join(", ");

type Company = LAUNCHES_QUERY_RESULT[number];
type Crop = { left?: number; right?: number; top?: number; bottom?: number };

// An image's size as it's served, cropped as set in the Studio. Its size is in
// its asset's id: "image-<hash>-1039x667-png".
function imageSize(ref: string, crop?: Crop | null) {
  const [, w, h] = ref.match(/-(\d+)x(\d+)-/) ?? [];
  if (!w || !h) return {};
  const { left = 0, right = 0, top = 0, bottom = 0 } = crop ?? {};
  const width = Number(w) * (1 - left - right);
  return { aspect: width / (Number(h) * (1 - top - bottom)), width: Math.min(IMAGE_WIDTH, Math.round(width)) };
}

function toMedia(items: Company["media"]): Media[] {
  const media = (items ?? []).flatMap((item): Media[] => {
    const caption = item.caption ?? "";
    if (item._type === "mediaVideo") {
      if (!item.videoUrl) return [];
      const { width, height, clipUrl, fullUrl, still } = item.light ?? {};
      return [
        {
          kind: "video",
          src: fullUrl ?? item.videoUrl,
          alt: caption,
          caption,
          aspect: width && height ? width / height : undefined,
          width: width ?? undefined,
          clip: clipUrl ?? undefined,
          still: still?.asset ? urlFor(still).width(STILL_WIDTH).fit("max").auto("format").url() : undefined,
        },
      ];
    }
    // A zine is only its first spread here; its pages turn on the home page's card.
    const images = item._type === "mediaZine" ? (item.pages ?? []).filter((page) => page.asset).slice(0, 1) : item.image ? [item.image] : [];
    return images.flatMap((image): Media[] => {
      if (!image.asset) return [];
      const src = urlFor(image).width(IMAGE_WIDTH).fit("max").auto("format").url();
      const alt = "alt" in image && image.alt ? image.alt : caption;
      return [{ kind: "image", src, alt, caption, ...imageSize(image.asset._ref, image.crop) }];
    });
  });
  // One image can be on several showcase cards; the strip shows it once.
  return media.filter((item, i) => media.findIndex(({ src }) => src === item.src) === i);
}

// The Studio's companies, ready for the directory (components/Launches.tsx).
export function toLaunches(result: LAUNCHES_QUERY_RESULT): Launch[] {
  return result.flatMap((company) => {
    const { id, launchDate, logoUrl } = company;
    if (!id || !launchDate || !logoUrl) return [];
    const name = company.name ?? "";
    const w = company.logoWidth ?? LOGO_WIDTH;
    return [
      {
        id,
        name,
        date: launchDate,
        color: company.color ?? COLOR,
        logo: logoUrl,
        w,
        h: w / (company.logoRatio || 1),
        media: toMedia(company.media),
        type: company.industry || PLACEHOLDER.type,
        founder: withCommas(company.founder || PLACEHOLDER.founder),
        blurb: company.blurb || PLACEHOLDER.blurb(name),
        backers: company.backers?.length ? company.backers : PLACEHOLDER.backers,
        link: company.launchUrl ?? undefined,
        website: company.website ?? undefined,
      },
    ];
  });
}
