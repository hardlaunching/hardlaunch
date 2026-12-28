import { PLACEHOLDER_TAGLINE_ASSETS, type TaglineAsset, type TaglineFrame } from "../data/tagline";
import type { TAGLINE_ASSETS_QUERY_RESULT } from "../../sanity.types";
import type { SanityImageSource } from "@sanity/image-url";
import { urlFor } from "./image";

// Each frame's opening, width over height, so the crop is made around the
// hotspot set in the Studio. Merch is a cut-out, shown whole.
const ASPECT: Record<TaglineFrame, number | null> = {
  video: 306 / 173,
  site: 275 / 176,
  zine: 11 / 7,
  polaroid: 263 / 169,
  image: 1.8,
  merch: null,
};

const WIDTH = 640; // about 2x the largest they're drawn

// An image at `width` pixels, cropped to its frame's opening.
export function framedUrl(image: SanityImageSource, frame: TaglineFrame, width: number) {
  const aspect = ASPECT[frame];
  const url = urlFor(image).width(width).auto("format");
  return aspect ? url.height(Math.round(width / aspect)).fit("crop").url() : url.url();
}

// The Studio's images, ready for the page; the placeholders while it has none.
export function toTaglineAssets(result: TAGLINE_ASSETS_QUERY_RESULT): TaglineAsset[] {
  const assets = (result ?? []).flatMap(({ _key, word, kind, caption, image }) => {
    if (!word || !kind || !image?.asset) return [];
    const src = framedUrl(image, kind, WIDTH);
    return [{ id: _key, word, frame: kind, src, caption: caption ?? "" }];
  });
  return assets.length > 0 ? assets : PLACEHOLDER_TAGLINE_ASSETS;
}
