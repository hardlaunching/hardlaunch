import type { POSTS_QUERY_RESULT } from "../../sanity.types";
import type { Cover } from "../components/CoverFrame";
import { urlFor } from "./image";

const WIDTH = 2400; // about 2x the largest it's drawn, across the blog's grid

const percent = (part: number) => `${(Math.min(1, Math.max(0, part)) * 100).toFixed(1)}%`;

// A post's cover image from the Studio, or null while it has none. The same file
// is used in every frame, whatever its shape, so the picture flying from the
// blog into a post (lib/coverMorph.ts) never swaps; each frame crops it around
// the hotspot, which is measured here within the Studio's own crop.
export function toPostCover(image: POSTS_QUERY_RESULT[number]["cover"]): Cover | null {
  if (!image?.asset) return null;
  const { crop, hotspot } = image;
  const left = crop?.left ?? 0;
  const top = crop?.top ?? 0;
  const width = 1 - left - (crop?.right ?? 0);
  const height = 1 - top - (crop?.bottom ?? 0);
  return {
    src: urlFor(image).width(WIDTH).fit("max").auto("format").url(),
    alt: image.alt ?? "",
    caption: image.caption ?? "",
    focus: hotspot
      ? `${percent(((hotspot.x ?? 0.5) - left) / width)} ${percent(((hotspot.y ?? 0.5) - top) / height)}`
      : undefined,
  };
}
