import {createImageUrlBuilder, type SanityImageSource} from "@sanity/image-url";
import {dataset, projectId} from "./client";

const builder = createImageUrlBuilder({projectId, dataset});

export const urlFor = (source: SanityImageSource) => builder.image(source);

type Cropped = {
  asset?: {_ref: string};
  crop?: {top?: number; bottom?: number; left?: number; right?: number};
};

// An image's width over height, within the Studio's own crop. Its size is in its
// asset's id (image-<hash>-<width>x<height>-<format>).
export function ratioOf({asset, crop}: Cropped): number | undefined {
  const size = asset?._ref.match(/-(\d+)x(\d+)-/);
  if (!size) return undefined;
  const width = Number(size[1]) * (1 - (crop?.left ?? 0) - (crop?.right ?? 0));
  const height = Number(size[2]) * (1 - (crop?.top ?? 0) - (crop?.bottom ?? 0));
  return width > 0 && height > 0 ? width / height : undefined;
}
