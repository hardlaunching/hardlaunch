import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Slide } from "../data/content";

type Spread = Extract<Slide, { kind: "image" }>;

// A leaf is this many strips across, each hinged on the one nearer the spine, so
// it can bend as it turns.
const STRIPS = 6;
const BEND = 14; // degrees at each hinge, before the two transitions overlap

// Half of a spread's image, its left or right page, or one strip of it: `strip`
// counts out from the spine. Dimmed while it's under another page or facing
// away, which shades a leaf as it lifts and settles.
function Page({ spread, side, lit, load, strip }: PageProps) {
  const count = strip === undefined ? 1 : STRIPS;
  const from = side === "right" ? count + (strip ?? 0) : count - 1 - (strip ?? 0);
  return (
    <div className="zine-page" data-side={side} data-lit={lit} data-edge={strip === undefined || strip === STRIPS - 1}>
      {load && (
        <img
          src={spread.src}
          alt=""
          draggable={false}
          fetchPriority={lit ? "high" : "low"}
          style={{ width: `${count * 200}%`, left: `${from * -100}%` }}
        />
      )}
    </div>
  );
}

type PageProps = { spread: Spread; side: "left" | "right"; lit: boolean; load: boolean; strip?: number };

// One strip of a leaf, and the rest of the leaf beyond it. A turned hinge is bent
// one way by `transform` and back by `rotate`, so it lies flat either way up; the
// first runs ahead of the second (styles.css), so on the way over the outer edge
// trails behind.
function Strip({ n, turned, page }: { n: number; turned: boolean; page: (side: "left" | "right", n: number) => ReactNode }) {
  const bend = turned && n > 0 ? BEND : 0;
  return (
    <div
      className="zine-strip"
      data-first={n === 0}
      style={{ transform: `rotateY(${bend}deg)`, rotate: `y ${-bend}deg` }}
    >
      {page("right", n)}
      {page("left", n)}
      {n < STRIPS - 1 && <Strip n={n + 1} turned={turned} page={page} />}
    </div>
  );
}

// A zine lying open at one spread, like a real booklet: every leaf is hinged at
// the spine, with the right page of one spread on its front and the left page of
// the next on its back, so changing `index` turns the leaves between. They're
// CSS transitions (.zine-leaf in styles.css), so quick clicks turn several at
// once and going back catches a page mid-turn.
//
// `active` is false while another zine is on show: it then stays open where it
// was, and comes back at its new spread without turning to it.
export function Zine({
  spreads,
  index,
  active,
  loadAll,
}: {
  spreads: Spread[];
  index: number;
  active: boolean;
  loadAll: boolean;
}) {
  const book = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(index);
  if (active && open !== index) setOpen(index);

  // Turning is on only once the browser has the leaves where they start.
  const [turning, setTurning] = useState(false);
  useLayoutEffect(() => {
    void book.current?.offsetWidth;
    setTurning(active);
  }, [active]);

  const last = spreads.length - 1;
  const load = (i: number) => loadAll || i === open;
  const page = (i: number, side: "left" | "right", strip?: number) => (
    <Page spread={spreads[i]} side={side} lit={i === open} load={load(i)} strip={strip} />
  );

  return (
    <div className="zine" role="img" aria-label={spreads[open].caption}>
      <div className="zine-book" data-turning={turning} ref={book}>
        <div className="zine-cover" data-side="left" data-covered={open > 0}>
          {page(0, "left")}
        </div>
        <div
          className="zine-cover"
          data-side="right"
          data-covered={open < last}
          style={{ transform: `translateZ(${-0.2 * (last + 1)}px)` }}
        >
          {page(last, "right")}
        </div>
        {spreads.slice(0, last).map((_, i) => (
          // Set a hair apart, so whichever side they lie on they stack in order.
          <div
            key={i}
            className="zine-leaf"
            data-covered={i !== open && i !== open - 1}
            style={{ transform: `rotateY(${i < open ? -180 : 0}deg) translateZ(${-0.2 * i}px)` }}
          >
            <Strip n={0} turned={i < open} page={(side, n) => page(side === "right" ? i : i + 1, side, n)} />
          </div>
        ))}
      </div>
    </div>
  );
}
