import type { Ref } from "react";
import { RisoImage } from "./RisoImage";

export type Cover = { src: string; caption: string };

// An image in its soft gray frame, the caption pressed into the strip along
// the bottom (.post-cover in views/pages.css). Given several covers it stacks
// them all and shows `active`, crossfading when that changes: the blog
// index's lead, and the landing page's tagline (Tagline.tsx). `riso` prints
// the pictures in the site's blue in a halftone screen (RisoImage), with
// extra ink pooled in the middle for text set over them.
export function CoverFrame({
  covers,
  active,
  riso = false,
  ref,
}: {
  covers: Cover[];
  active: Cover;
  riso?: boolean;
  ref?: Ref<HTMLElement>;
}) {
  const layers = [...new Map(covers.map((cover) => [cover.src, cover])).values()];
  if (!layers.some((cover) => cover.src === active.src)) layers.push(active);
  return (
    <figure className="post-cover" ref={ref}>
      {layers.map((cover) =>
        riso ? (
          <RisoImage key={cover.src} src={cover.src} pool={0.55} data-active={cover.src === active.src || undefined} />
        ) : (
          <img key={cover.src} src={cover.src} alt="" draggable={false} data-active={cover.src === active.src || undefined} />
        ),
      )}
      {layers.map((cover) => (
        <figcaption key={cover.src} data-active={cover.src === active.src || undefined}>
          {cover.caption}
        </figcaption>
      ))}
    </figure>
  );
}
