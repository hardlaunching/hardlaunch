// Everything you would normally swap lives here.
//
// The landing page's cards and the launch directory get their media from Sanity
// (Client work, in the Studio). The slides here are only for the unused "feature"
// and "grid" layouts. To give those real media, drop files in public/assets/media
// and replace a `placeholder` slide with one of these:
//   { kind: "image", src: "/assets/media/foo.jpg", caption: "Brand film" }
//   { kind: "video", src: "/assets/media/foo.mp4", caption: "Brand film" }
// Add a slide to the main thumbnail and the progress bar gains a segment.

export type Slide =
  | { kind: "image"; src: string; caption: string }
  | { kind: "video"; src: string; poster?: string; caption: string }
  | { kind: "placeholder"; label: string; caption: string };

export type TagColors = { bg: string; fg: string };

export type Thumbnail = {
  name: string;
  year: string;
  tag: TagColors;
  border: string;
  durationMs: number;
  slides: Slide[];
};

const placeholders = (from: number, to: number, total: number): Slide[] =>
  Array.from({ length: to - from + 1 }, (_, i) => {
    const n = from + i;
    return {
      kind: "placeholder" as const,
      label: `Placeholder ${n}/${total}`,
      caption: `Placeholder caption ${n}`,
    };
  });

// Which landing-page thumbnail layout to show:
//   "feature" — one large thumbnail with two smaller ones beside it (mainThumbnail + sideThumbnails)
//   "grid"     — six equal thumbnails, 2 rows by 3 columns (gridThumbnails)
//   "grid-2x2" — four equal thumbnails, 2 rows by 2 columns (the first four of gridThumbnails)
//   "media"    — one component per kind of work (video, zine, site, merch),
//                 scattered, each cycling through its own examples (mediaShowcase)
export type ThumbnailLayout = "feature" | "grid" | "grid-2x2" | "media";
export const THUMBNAIL_LAYOUT: ThumbnailLayout = "media";

const ghost: Thumbnail = {
  name: "Ghost",
  year: "2026",
  tag: { bg: "#ffffff", fg: "#a0a0a0" },
  border: "#c6c6c6",
  durationMs: 6000,
  slides: [{ kind: "image", src: "/assets/media/ghost.webp", caption: "Launch video" }, ...placeholders(2, 7, 7)],
};

const eigen: Thumbnail = {
  name: "Eigen",
  year: "2026",
  tag: { bg: "#d7ffb1", fg: "#62ca00" },
  border: "#caffaf",
  durationMs: 5000,
  slides: [{ kind: "image", src: "/assets/media/eigen.webp", caption: "Website" }, ...placeholders(2, 3, 3)],
};

const tomo: Thumbnail = {
  name: "Tomo",
  year: "2026",
  tag: { bg: "#fffc78", fg: "#b7b300" },
  border: "#f3ff74",
  durationMs: 7000,
  slides: [{ kind: "image", src: "/assets/media/tomo.webp", caption: "Launch merch" }, ...placeholders(2, 3, 3)],
};

const metis: Thumbnail = {
  name: "Metis",
  year: "2026",
  tag: { bg: "#d3f5c0", fg: "#296d07" },
  border: "#c4efb0",
  durationMs: 6500,
  slides: placeholders(1, 3, 3),
};

const flora: Thumbnail = {
  name: "Flora",
  year: "2025",
  tag: { bg: "#ececec", fg: "#3d3d3d" },
  border: "#d9d9d9",
  durationMs: 6000,
  slides: [{ kind: "image", src: "/assets/media/flora.webp", caption: "Launch" }, ...placeholders(2, 3, 3)],
};

const osmosis: Thumbnail = {
  name: "Osmosis",
  year: "2025",
  tag: { bg: "#c8ecff", fg: "#0086c4" },
  border: "#b5e4ff",
  durationMs: 5500,
  slides: [{ kind: "image", src: "/assets/media/osmosis.webp", caption: "Launch" }, ...placeholders(2, 3, 3)],
};

const spur: Thumbnail = {
  name: "Spur",
  year: "2025",
  tag: { bg: "#ffd6de", fg: "#ff607e" },
  border: "#ffc6d1",
  durationMs: 6000,
  slides: [{ kind: "image", src: "/assets/media/spur.webp", caption: "Launch" }, ...placeholders(2, 3, 3)],
};

// "feature" layout.
export const mainThumbnail: Thumbnail = ghost;
export const sideThumbnails: Thumbnail[] = [eigen, tomo];

// "grid" and "grid-2x2" layouts, in reading order (top row left to right, then
// the next row). The 2x2 grid shows only the first four.
export const gridThumbnails: Thumbnail[] = [ghost, eigen, tomo, metis, osmosis, spur];

// "media" layout: one component per kind of work, each slowly cycling through
// its own examples, which come from Sanity (sanity/showcase.ts). An example's
// pills show the company it was made for.
//
// Where each component sits, in design px (rem x 10) on the 1728-wide frame:
//   x: from the centre of the page to the component's left edge
//   y: from the top of the thumbnail area (--grid-top) to the component's middle,
//      so the cards in a row share one y and sit centred on it
//   width: the component's width; its height follows from its frame
//   z: stacking, higher is in front
// offsetMs delays a component's first change, so they don't all switch at once.
// Cards sit an even gap (20) apart, across and down, and each row is centred on
// the page as a group. --media-scale in styles.css sizes the lot. Moving or
// resizing one card means moving its neighbours to keep the gaps.
export type MediaKind = "video" | "zine" | "site" | "merch" | "polaroid" | "placeholder";

// `id` is the company's slug in Sanity, so its label can jump to its directory
// row; `key` is the piece of work's own. A zine is several examples in a row, one per
// spread, all with its `piece`; anything else is one.
export type MediaExample = Pick<Thumbnail, "name" | "year" | "tag"> & {
  id: string;
  key: string;
  piece: string;
  slide: Slide;
};

// `id` is the name of the card's list in the Studio (Landing page).
export type MediaSlot = {
  id: "site" | "video" | "zine" | "polaroid" | "video2";
  kind: MediaKind;
  x: number;
  y: number;
  width: number;
  z: number;
  durationMs: number;
  offsetMs: number;
};

export type MediaComponent = MediaSlot & { examples: MediaExample[] };

// Desktop: two rows, centred on the page. Site, video and zine along the top;
// merch and a second video under them. x and y are each card's top-left in
// design px from the centre of the page (phones ignore them, see styles.css).
// The order only matters on phones: the first card runs the full width, then the
// next two stack on the left and the last two on the right, the tallest (zine)
// with the shortest (video) so both columns end about level.
export const mediaShowcase: MediaSlot[] = [
  {
    id: "video",
    kind: "video",
    x: -180,
    y: 138,
    width: 345,
    z: 3,
    durationMs: 7000,
    offsetMs: 0,
  },
  {
    id: "zine",
    kind: "zine",
    x: 185,
    y: 138,
    width: 345,
    z: 1,
    durationMs: 5000, // each spread
    offsetMs: 2600,
  },
  // A second video: the two take turns with the videos.
  {
    id: "video2",
    kind: "video",
    x: 3,
    y: 412,
    width: 345,
    z: 1,
    durationMs: 7800,
    offsetMs: 2000,
  },
  {
    id: "site",
    kind: "site",
    x: -530,
    y: 138,
    width: 330,
    z: 2,
    durationMs: 7500,
    offsetMs: 1300,
  },
  // A rounded polaroid: the photo set into a white card, the label on its chin.
  {
    id: "polaroid",
    kind: "polaroid",
    x: -347,
    y: 412,
    width: 330,
    z: 2,
    durationMs: 8500,
    offsetMs: 3900,
  },
];

// The companies whose logos are balloons, in the header and the intro. The
// directory's companies are in Sanity (Client work, in the Studio), so a new one
// usually goes in both. To add a balloon:
//   1. Export its logo from Figma as an SVG and save it as
//      src/assets/logos/<id>.svg (e.g. "acme" -> acme.svg).
//   2. Add a line here with its id.
// Balloon size comes from the SVG; anything exported far outside 60-120 wide is
// rescaled to fit.
//
// Everything else is optional, and worked out when left out:
//   link: the launch post; opened in a new tab when the balloon (not dragged) is
//     clicked
//   home: top-left of the balloon in the header, on the 1728-wide Figma frame
//   scatter / scatterPhone: which part of the even ring around the logo it takes
export type Point = [number, number];

export type Company = {
  id: string;
  link?: string;
  home?: Point;
  scatter?: Point;
  scatterPhone?: Point;
};

export const companies: Company[] = [
  { id: "ghost", link: "https://x.com/zainmfj/status/2107146556176798081", home: [439.09, 0], scatter: [-255, -240], scatterPhone: [-65, -265] },
  { id: "tomo", link: "https://x.com/justoutquan/status/2070175262973862077", home: [514.13, 9.81], scatter: [-120, -175], scatterPhone: [-20, -135] },
  { id: "eigen", link: "https://x.com/paulscherer/status/2044812094953164914", home: [1160.1, 7.53], scatter: [95, -230], scatterPhone: [55, -250] },
  { id: "omen", link: "https://x.com/FounderLaberge/status/2071630096545575317", home: [353.53, 56.92], scatter: [-255, -105], scatterPhone: [-172, -75] },
  { id: "spur", link: "https://www.linkedin.com/posts/anushka-nijhawan-8380361b1_were-excited-to-share-that-spur-has-raised-activity-7318673319002546178-bY3n", home: [344.07, 150.22], scatter: [-390, -195], scatterPhone: [-125, -205] },
  { id: "listen-labs", link: "https://www.linkedin.com/posts/juengermann_my-first-three-startups-failed-i-learned-activity-7320831755161063424-vxgT", home: [0, 0], scatter: [-85, 225], scatterPhone: [-60, 255] },
  { id: "osmosis", link: "https://www.linkedin.com/posts/kasey-zhang_were-excited-to-finally-launch-osmosis-activity-7384264333322584085-Su8T", home: [1336.92, 3.24], scatter: [285, -120], scatterPhone: [140, -140] },
  { id: "fulcrum", link: "https://www.linkedin.com/feed/update/urn:li:activity:7421952680555728897/", home: [1550.31, 82.53], scatter: [370, 90], scatterPhone: [165, 125] },
  { id: "general-intelligence", link: "https://www.x.com/ndrewpignanelli/status/1965452670128587033/" },
  { id: "beacon", link: "https://x.com/leonardtang_/status/2100618984026730503?a=-_Xy3a7jUq0j0qtZf5g&s=46" },
  { id: "metis", link: "https://www.linkedin.com/posts/aryan-shah1_today-we-are-welcoming-the-metis-team-to-activity-7440073534116331520-80H6", home: [150.98, 91.02], scatter: [-310, 105], scatterPhone: [-110, 125] },
  { id: "flora", link: "https://x.com/weberwongwong/status/1894794612398792974", home: [247.1, 0.02], scatter: [-425, 20], scatterPhone: [-183, 40] },
  { id: "andera", link: "https://www.linkedin.com/posts/aryo-patel_today-were-announcing-anderas-37m-series-ugcPost-7485003453094850560-yIbF/", home: [1646.36, 7.62], scatter: [150, 215], scatterPhone: [70, 240] },
  { id: "corridor", link: "https://www.linkedin.com/feed/update/urn:li:activity:7507831338272743424/", home: [1407.12, 155.36], scatter: [445, -205], scatterPhone: [183, -35] },
  { id: "haize-labs", link: "https://x.com/haizelabs/status/1800936720990384174", home: [81.12, 4.12], scatter: [-330, 215], scatterPhone: [-165, 205] },
  { id: "coframe", link: "https://www.linkedin.com/posts/coframe-ai_today-were-announcing-35m-in-total-funding-activity-7525619452525142016--Ix3", home: [1247.78, 2], scatter: [245, -250], scatterPhone: [150, -245] },
  { id: "general-translation", link: "https://x.com/archiemckenzie_/status/2120195855840059638?s=46" },
];

// Widths of the five tiles in an expanded directory row, in design px.
export const tileWidths = [204.595, 114.455, 155.823, 155.823, 188.347];
