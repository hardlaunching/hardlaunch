// The landing page's tagline: the words in its middle line, and the images that
// come and go around it, a few for each word. The images are chosen in Sanity
// (Landing page > Images on scroll).
export const TAGLINE_WORDS = ["videos", "design", "sites", "events", "marketing"] as const;
export type TaglineWord = (typeof TAGLINE_WORDS)[number];

// The frame an image sits in: the showcase cards' (MediaShowcase.tsx), or
// "image", the blog's captioned one (CoverFrame.tsx).
export type TaglineFrame = "video" | "zine" | "site" | "merch" | "polaroid" | "image";

// `ratio` is the picture's width over height, for the "image" frame, which takes
// its shape. The others are a fixed shape, and the picture is cropped to it.
export type TaglineAsset = {
  id: string;
  word: TaglineWord;
  frame: TaglineFrame;
  src: string;
  caption: string;
  ratio?: number;
};
