// What's scattered over the about page (views/About.tsx): polaroids and
// stickers, laid out from the Figma mockup.

// Where a piece rests: its middle, as [x, y, width, turn]. x is from the
// page's center line and y from the top of the stage, both in rem, like the
// width; the turn is in degrees. On phones the polaroids are gathered below the
// text, and some stickers run off the sides of the screen beside it. There a y below zero counts up from the
// stage's bottom instead, since how tall the text above it is varies.
export type Spot = [x: number, y: number, width: number, turn: number];

// How much faster than the text a piece moves up as the page scrolls, as a
// share of the scroll (0 moves with the text). Stickers on a polaroid go a
// little faster than it does.
export type Piece = { id: string; at: Spot; phone: Spot; drift: number } & (
  | { kind: "polaroid"; src: string; alt: string; focus: string } // focus: object-position
  | { kind: "sticker"; src: string }
  | { kind: "note"; src: string; alt: string } // words on a strip of paper
);

// Smaller copies of the photos in src/assets/irls, and the stickers in
// src/assets/stickers_hl, both in public/assets.
const irl = (name: string) => `/assets/irls/${name}.webp`;
// The two with shading are pictures of their SVGs (scripts/render-frames.mjs).
const sticker = (n: number) => `/assets/stickers_hl/sticker${n}.${n === 1 || n === 5 ? "webp" : "svg"}`;

// Later ones lie on top, and stickers always on top of polaroids.
export const ABOUT_PIECES: Piece[] = [
  { id: "camp", kind: "polaroid", src: irl("camp"), alt: "Everyone at Camp Hard Launch in matching blue shirts", focus: "50% 100%", at: [-30.6, 17, 24.4, -20.5], phone: [-9.6, -29.5, 19.5, -6], drift: 0.1 },
  { id: "peace", kind: "polaroid", src: irl("peace"), alt: "Three friends holding up peace signs in front of a wall of photos", focus: "50% 100%", at: [-37.4, 30.6, 24.4, -13.5], phone: [9.6, -27.5, 19.5, 5], drift: 0.18 },
  { id: "field", kind: "polaroid", src: irl("field"), alt: "Four people with cameras in a field of dry grass", focus: "50% 75%", at: [38.5, 28.7, 24.4, 14.5], phone: [-9.4, -13.2, 19.5, 4], drift: 0.14 },
  { id: "pool", kind: "polaroid", src: irl("pool"), alt: "Three friends by a pool, under tall trees", focus: "50% 62%", at: [40.8, 64.7, 24.4, -8.6], phone: [9.8, -11.5, 19.5, -5], drift: 0.22 },
  { id: "hearts", kind: "sticker", src: sticker(1), at: [-43.7, 21.7, 12.3, 4], phone: [-18.2, 5.5, 10.5, -14], drift: 0.21 },
  { id: "i-heart-hl", kind: "sticker", src: sticker(2), at: [-40.4, 56.5, 8.1, 25], phone: [-20.4, 27, 8.4, -14], drift: 0.08 },
  { id: "katakana", kind: "sticker", src: sticker(3), at: [47.1, 39.1, 13.8, -13.5], phone: [18.6, 3.5, 11.5, 12], drift: 0.18 },
  { id: "script", kind: "sticker", src: sticker(4), at: [51.5, 56, 11.8, 0], phone: [-0.4, -5, 8.6, 0], drift: 0.26 },
  { id: "bubble", kind: "sticker", src: sticker(5), at: [21.7, 79.2, 9.1, 0], phone: [19.6, 38.5, 8, 0], drift: 0 },
  { id: "rooting", kind: "note", src: "/assets/stickers_hl/rooting.webp", alt: "we’re rooting for you <3", at: [-37.2, 71.9, 28.6, 12], phone: [0, -21.4, 20, -4], drift: 0.12 },
];

// The manifesto, a paragraph each, for while the Studio's field is empty
// (app/about/page.tsx).
export const ABOUT_TEXT = [
  "You can spend years building something worth paying attention to. Then you get one chance to introduce it. Most teams give that part a week.",
  "We think the launch deserves the same care as the product. We work alongside founders to find the story, then make the film, design the brand, build the site, and throw the party. Whatever it takes to get that story out into the world.",
  "Most people don’t remember most launches.",
  "Give them something to root for.",
];
