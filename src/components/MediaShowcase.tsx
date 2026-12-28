"use client";

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { MediaComponent, MediaExample, Slide } from "../data/content";
import { useIntroRevealed } from "../lib/intro";
import { useDrag, type Inset } from "../lib/useDrag";
import { useFollow } from "../lib/useFollow";
import { showLaunch } from "./Launches";
import { SlideMedia, useReducedMotion } from "./CyclingMedia";
import { Zine } from "./Zine";
const siteFrame = "/assets/frames/site.webp";
const videoFrame = "/assets/frames/video.webp";

// The cards can be dragged around the hero, inside these margins (in rem). The
// top and bottom ones are cloud lines, from --media-top and
// --media-bottom-clouds in styles.css. Past them they rubber-band, and spring
// back when let go.
const MARGIN = { right: 4, left: 14 };

// Switch dragging the cards around the hero on (desktop with a mouse only) or off.
export const MEDIA_DRAGGABLE = false;

const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
const cssRem = (name: string) =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) * remPx();

const canDrag = () =>
  matchMedia("(hover: hover) and (pointer: fine) and (min-width: 900px)").matches &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches;

// Cycles through `count` examples: the first change waits `offsetMs` longer, so
// the components don't all switch together. Holds while not `enabled` (intro,
// reduced motion, hover, dragging). `step` moves by hand (+1 or -1), and the
// next automatic change then waits a full `durationMs` from there.
function useCycle(count: number, durationMs: number, offsetMs: number, enabled: boolean) {
  const [index, setIndex] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!enabled || count < 2) return;
    const wait = started ? durationMs : durationMs + offsetMs;
    const timer = window.setTimeout(() => {
      setStarted(true);
      setIndex((i) => (i + 1) % count);
    }, wait);
    return () => window.clearTimeout(timer);
  }, [index, count, durationMs, offsetMs, enabled, started]);

  const step = (by: 1 | -1) => {
    setStarted(true);
    setIndex((i) => (i + by + count) % count);
  };
  return [index, step] as const;
}

// False while the card is scrolled well out of view, so its videos stop.
function useInView(ref: RefObject<HTMLElement | null>) {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: "100px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return inView;
}

type ScreenProps = { item: MediaComponent; index: number; playing: boolean; step: (by: 1 | -1) => void };

// The examples by piece of work, and where in the list each one starts.
function toPieces(examples: MediaExample[]) {
  const pieces: { key: string; start: number; slides: Slide[] }[] = [];
  examples.forEach(({ piece, slide }, i) => {
    const last = pieces.at(-1);
    if (last?.key === piece) last.slides.push(slide);
    else pieces.push({ key: piece, start: i, slides: [slide] });
  });
  return pieces;
}

// The media, with its left and right halves as back and forward buttons (the
// cursor turns into an arrow over each, see Cursor.tsx). Only the frame or
// label around it drags the card. Only the example showing and the ones either
// side of it are loaded, and those two only once the intro is over, so what's
// on show comes first. A zine turns its own pages, and only fades to another zine.
function Screen({ item, index, playing, step }: ScreenProps) {
  const count = item.examples.length;
  const pieces = toPieces(item.examples);
  const revealed = useIntroRevealed();
  const near = (i: number) => i === index || (revealed && [1, count - 1].includes((i - index + count) % count));
  return (
    <div className="media-screen">
      {pieces.map(({ start, slides }) => {
        const active = index >= start && index < start + slides.length;
        const spreads = slides.filter((slide) => slide.kind === "image");
        return (
          <div key={item.examples[start].key} className="slide" data-active={active} aria-hidden={!active}>
            {slides.some((_, i) => near(start + i)) &&
              (item.kind === "zine" && spreads.length > 0 ? (
                <Zine
                  spreads={spreads}
                  index={active ? index - start : 0}
                  active={active}
                  loadAll={revealed}
                />
              ) : (
                <SlideMedia slide={slides[0]} active={active} playing={playing} />
              ))}
          </div>
        );
      })}
      {item.examples.length > 1 && (
        <>
          <button
            type="button"
            className="media-nav"
            data-dir="prev"
            aria-label={`Previous ${item.kind}`}
            onClick={() => step(-1)}
          />
          <button
            type="button"
            className="media-nav"
            data-dir="next"
            aria-label={`Next ${item.kind}`}
            onClick={() => step(1)}
          />
        </>
      )}
    </div>
  );
}

// The company pill, then the year printed straight onto the surface it sits on.
// Keyed so it pops when the piece of work changes, not at each page of a zine.
// Clicking it opens the company's row in the directory.
function Label({ example }: { example: MediaExample }) {
  const { bg, fg } = example.tag;
  return (
    <button
      type="button"
      className="media-label"
      key={example.piece}
      aria-label={`${example.name} in the directory`}
      onClick={() => showLaunch(example.id)}
    >
      <span className="tag" style={{ "--pill": bg, "--pill-fg": fg, color: fg } as CSSProperties}>
        {example.name}
      </span>
      <span className="media-year">{example.year}</span>
    </button>
  );
}

// The frame each kind of work sits in. Video and site are the Figma frames
// (assets/frames); the polaroid is a white card with the label on its chin;
// the zine and merch stand on their own, labelled by a plate.
function Frame({ item, index, playing, step }: ScreenProps) {
  const label = <Label example={item.examples[index]} />;
  const art = item.kind === "video" ? videoFrame : item.kind === "site" ? siteFrame : null;

  if (item.kind === "polaroid") {
    return (
      <div className="media-frame media-frame-polaroid">
        <Screen item={item} index={index} playing={playing} step={step} />
        <div className="media-tags">{label}</div>
      </div>
    );
  }
  if (art) {
    return (
      <div className={`media-frame media-frame-${item.kind}`}>
        <img className="media-frame-art" src={art} alt="" draggable={false} />
        <Screen item={item} index={index} playing={playing} step={step} />
        <div className="media-tags">{label}</div>
      </div>
    );
  }
  return (
    <>
      <div className="media-plate">{label}</div>
      <div className={`media-frame media-frame-${item.kind}`}>
        <Screen item={item} index={index} playing={playing} step={step} />
      </div>
    </>
  );
}

// The cloud strip in front of the cards at the top cloud line (<Clouds front>
// in Hero.tsx, .top-clouds) stays put; only the stretch of it around a card
// pushed up past the line shows, so dragging along it shows different parts.
// Whichever card is furthest in owns it.
let topCloudOwner: string | null = null;

function revealTopCloud(kind: string, amount: number, card: HTMLElement | null) {
  const layer = card?.closest(".hero")?.querySelector<HTMLElement>(".top-clouds");
  if (!layer || !card) return;
  if (amount <= 0) {
    if (topCloudOwner !== kind) return;
    topCloudOwner = null;
    layer.style.setProperty("--engulf", "0");
    return;
  }
  topCloudOwner = kind;
  const r = card.getBoundingClientRect();
  const h = layer.getBoundingClientRect();
  layer.style.setProperty("--engulf", amount.toFixed(3));
  layer.style.setProperty("--cx", `${(r.left + r.width / 2 - h.left).toFixed(1)}px`);
  layer.style.setProperty("--cw", `${r.width.toFixed(1)}px`);
}

let topZ = 10;

// The cards hold still, and bob gently only while a mouse is over one: a slow
// drift round a small loop with a hint of tilt. Each card has its own period, so
// two hovered in turn don't move alike. Letting go eases it back to rest from
// wherever it is in the loop.
const FLOAT_KEYFRAMES: Keyframe[] = [
  { transform: "translate3d(0, 0, 0) rotate(0deg)" },
  { transform: "translate3d(0.25rem, -0.6rem, 0) rotate(0.25deg)" },
  { transform: "translate3d(0, -0.9rem, 0) rotate(0deg)" },
  { transform: "translate3d(-0.25rem, -0.4rem, 0) rotate(-0.25deg)" },
  { transform: "translate3d(0, 0, 0) rotate(0deg)" },
];
const FLOAT_SETTLE_MS = 500;

function useHoverFloat(ref: RefObject<HTMLElement | null>, hovered: boolean, order: number) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !hovered) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const float = el.animate(FLOAT_KEYFRAMES, {
      duration: 3600 + ((order * 700) % 1600),
      easing: "ease-in-out",
      iterations: Infinity,
    });
    return () => {
      const from = getComputedStyle(el).transform;
      float.cancel();
      el.animate([{ transform: from }, { transform: "none" }], {
        duration: FLOAT_SETTLE_MS,
        easing: "cubic-bezier(0.25, 1, 0.5, 1)",
      });
    };
  }, [ref, hovered, order]);
}

function MediaCard({
  item,
  order,
  autoplay,
  draggable,
}: {
  item: MediaComponent;
  order: number;
  autoplay: boolean;
  draggable: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const [z, setZ] = useState(item.z);
  const { hitRef, targetRef } = useFollow<HTMLDivElement, HTMLDivElement>(0.5);
  const figureRef = useRef<HTMLElement>(null);
  const playing = useInView(figureRef) && autoplay;
  const [index, step] = useCycle(item.examples.length, item.durationMs, item.offsetMs, playing && !hovered);
  const floatRef = useRef<HTMLDivElement>(null);
  useHoverFloat(floatRef, hovered, order);
  const example = item.examples[index];

  const dragRef = useDrag<HTMLDivElement>({
    enabled: draggable,
    // Grabbed by its frame or label only; the media itself is for clicking through.
    handle: (target) => !target.closest(".media-screen"),
    container: () => figureRef.current?.closest(".hero") ?? null,
    inset: (): Inset => {
      const rem = remPx();
      return {
        top: cssRem("--media-top"),
        right: MARGIN.right * rem,
        bottom: cssRem("--media-bottom-clouds"),
        left: MARGIN.left * rem,
      };
    },
    onGrab: () => setZ(++topZ),
    onOvershoot: (top) => revealTopCloud(`${item.kind}-${order}`, top, dragRef.current),
  });

  const style = {
    "--x": item.x,
    "--y": item.y,
    "--w": item.width,
    zIndex: z,
  } as CSSProperties;

  return (
    <>
      <figure
        className="media-card"
        data-kind={item.kind}
        data-draggable={draggable || undefined}
        style={style}
        ref={figureRef}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        aria-label={`${item.kind}: ${example.name}, ${example.slide.caption}`}
      >
        <div
          className="media-drag"
          ref={(el) => {
            dragRef.current = el;
            hitRef.current = el;
          }}
        >
          {/* Still until hovered with a mouse, then a slight bob (useHoverFloat). */}
          <div className="media-float" ref={floatRef}>
            <div className="media-card-inner" ref={targetRef}>
              <Frame item={item} index={index} playing={playing} step={step} />
            </div>
          </div>
        </div>
      </figure>
    </>
  );
}

function useCanDrag() {
  // Not on the server; checked once the page is running in the browser.
  const [can, setCan] = useState(false);
  useEffect(() => {
    const onChange = () => setCan(canDrag());
    onChange();
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
  }, []);
  return can;
}

export function MediaShowcase({ items }: { items: MediaComponent[] }) {
  const revealed = useIntroRevealed();
  const reduced = useReducedMotion();
  const draggable = useCanDrag() && revealed && MEDIA_DRAGGABLE;
  return (
    <div className="media-stage">
      {/* Keyed by its examples, so a change in the Studio starts the card over. */}
      {items.map((item, order) => (
        <MediaCard
          key={[order, ...item.examples.map(({ key }) => key)].join()}
          item={item}
          order={order}
          autoplay={revealed && !reduced}
          draggable={draggable}
        />
      ))}
    </div>
  );
}
