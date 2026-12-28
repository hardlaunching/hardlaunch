import type { ReactNode, Ref } from "react";
import { RisoImage } from "./RisoImage";

// `focus` is the point to keep in view where it's cropped, as an object-position.
export type Cover = { src: string; caption: string; alt?: string; focus?: string };

// An image in its soft gray frame, the caption pressed into the strip along
// the bottom (.post-cover in views/pages.css). Given several covers it stacks
// them all and shows `active`, crossfading when that changes. `thin` is the
// blog index's: an even ring all round, with no strip and the caption hidden;
// `children` sit over the picture (its category pill). `riso` prints
// the pictures in the site's blue in a halftone screen (RisoImage), with
// extra ink pooled in the middle for text set over them. `lazy` is for one
// that's further down its page.
export function CoverFrame({
  covers,
  active,
  riso = false,
  lazy = false,
  thin = false,
  children,
  ref,
}: {
  covers: Cover[];
  active: Cover;
  riso?: boolean;
  lazy?: boolean;
  thin?: boolean;
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}) {
  const layers = [...new Map(covers.map((cover) => [cover.src, cover])).values()];
  if (!layers.some((cover) => cover.src === active.src)) layers.push(active);
  return (
    <figure className="post-cover" data-thin={thin || undefined} ref={ref}>
      {layers.map((cover) =>
        riso ? (
          <RisoImage key={cover.src} src={cover.src} pool={0.55} data-active={cover.src === active.src || undefined} />
        ) : (
          <img key={cover.src} src={cover.src} alt={cover.alt ?? ""} style={{ objectPosition: cover.focus }} loading={lazy ? "lazy" : undefined} draggable={false} data-active={cover.src === active.src || undefined} />
        ),
      )}
      {layers.map((cover) => (
        <figcaption key={cover.src} data-active={cover.src === active.src || undefined}>
          {cover.caption}
        </figcaption>
      ))}
      {children}
    </figure>
  );
}
