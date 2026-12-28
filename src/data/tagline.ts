// The landing page's tagline: the words in its middle line, and the images that
// come and go around it, a few for each word. The images are chosen in Sanity
// (Landing page > Tagline images); these placeholders show until there are any.
export const TAGLINE_WORDS = ["videos", "design", "sites", "events", "marketing"] as const;
export type TaglineWord = (typeof TAGLINE_WORDS)[number];

// The frame an image sits in: the showcase cards' (MediaShowcase.tsx), or
// "image", the blog's captioned one (CoverFrame.tsx).
export type TaglineFrame = "video" | "zine" | "site" | "merch" | "polaroid" | "image";

export type TaglineAsset = { id: string; word: TaglineWord; frame: TaglineFrame; src: string; caption: string };

const asset = (word: TaglineWord, frame: TaglineFrame, file: string, caption: string): TaglineAsset => ({
  id: `${word}-${file}`,
  word,
  frame,
  src: `/assets/media/${file}.webp`,
  caption,
});

export const PLACEHOLDER_TAGLINE_ASSETS: TaglineAsset[] = [
  asset("videos", "video", "eigen", "Eigen, 2026"),
  asset("videos", "video", "ghost", "Ghost, 2026"),
  asset("videos", "image", "osmosis", "Osmosis, 2025"),
  asset("videos", "video", "spur", "Spur, 2025"),
  asset("design", "zine", "zine", "Ghost, 2026"),
  asset("design", "image", "tomo", "Tomo, 2026"),
  asset("design", "polaroid", "spur", "Spur, 2025"),
  asset("design", "zine", "flora", "Flora, 2025"),
  asset("sites", "site", "tomo", "Tomo, 2026"),
  asset("sites", "site", "eigen", "Eigen, 2026"),
  asset("sites", "image", "ghost", "Ghost, 2026"),
  asset("sites", "site", "osmosis", "Osmosis, 2025"),
  asset("events", "polaroid", "flora", "Flora, 2025"),
  asset("events", "image", "spur", "Spur, 2025"),
  asset("events", "polaroid", "osmosis", "Osmosis, 2025"),
  asset("events", "polaroid", "ghost", "Ghost, 2026"),
  asset("marketing", "image", "spur", "Spur, 2025"),
  asset("marketing", "zine", "zine", "Ghost, 2026"),
  asset("marketing", "video", "eigen", "Eigen, 2026"),
  asset("marketing", "polaroid", "flora", "Flora, 2025"),
];
