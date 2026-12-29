"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { TAGLINE_WORDS, type TaglineAsset } from "../data/tagline";
import { useIntroRevealed } from "../lib/intro";
import { shineText } from "../lib/shine";
import { onPassTagline } from "../lib/taglinePass";
import { TOUCH } from "../lib/touch";
import { CoverFrame } from "./CoverFrame";

// The line under the logo. The earlier version, with hover previews on
// "videos, design, sites, events, marketing", is in git history (main).
export function Tagline() {
  return (
    <p className="tagline">
      We get the world rooting for you
      <br />
      through whatever it takes.
    </p>
  );
}

// Where the images sit around the text: each one's middle, from the middle of
// the stage, and its width, in the stage's unit (--u in styles.css, about a
// rem). `at` is [x, y, width] on desktop; `phone` is [x, y], where they're all
// one width. Without one of them it's left out there: phones fit more, smaller.
// Uneven heights, all upright. Sets that follow each other keep clear of each
// other as well as of the text, for when a quick scroll swaps them at once.
type Slot = { at?: [number, number, number]; phone?: [number, number] };

// One list for each word, in TAGLINE_WORDS' order.
const WORD_SLOTS: Slot[][] = [
  [
    { at: [-33, -13, 21], phone: [-13, -12] },
    { at: [30, 14, 20], phone: [13, 12] },
    { at: [6, -19, 17], phone: [0, -22] },
    { phone: [-1, 22] },
  ],
  [
    { at: [33, -12, 20], phone: [13, -14] },
    { at: [-29, 15, 20], phone: [-13, 13] },
    { at: [-7, 20, 17], phone: [12, 23] },
    { phone: [-12, -23] },
  ],
  [
    { at: [-10, -19, 19], phone: [0, -12] },
    { at: [36, 3, 18], phone: [0, 11] },
    { at: [14, 20, 18], phone: [-13, 23] },
    { phone: [14, -24] },
  ],
  [
    { at: [-36, -13, 19], phone: [13, -12] },
    { at: [-14, 19, 18], phone: [-13, 12] },
    { at: [24, -17, 18], phone: [0, -22] },
    { phone: [1, 22] },
  ],
  [
    { at: [31, 12, 20], phone: [-13, -14] },
    { at: [-32, 10, 18], phone: [13, 13] },
    { at: [-4, -19, 18], phone: [-12, 23] },
    { phone: [13, -23] },
  ],
];

// The shapes around the last line (public/assets/tagline) here and there on a
// fine grid, every other row shifted half a step: loosely scattered on every
// side of the text (scatter, below). They fade out toward the text and toward an
// oval edge. In the stage's unit, from its middle: `gap` is the step across and
// down, `reach` the half-width and half-height of that edge, `clear` of the oval
// kept empty for the text. Phones have their own spots (PHONE_SPOTS).
type Grid = {
  gap: [number, number];
  reach: [number, number];
  clear: [number, number];
  size: number;
};
const GRID: Grid = { gap: [6.4, 5.4], reach: [58, 36], clear: [26, 7.5], size: 4.6 };
// How many are together in each place: mostly one, and a few small groups.
const GROUPS = [3, 1, 2, 1, 3, 1, 2, 1, 2, 1];
const LOWEST = 25; // how far down its shapes can be: the hero, which cuts them off, ends just above the stage's end
const POPS = { desktop: 1100, phone: 1100 }; // ms: over how long they pop in, one here, one there

type Cell = { x: number; y: number; size: number; fade: number; only: "desktop" | "phone" };

function cells({ gap, reach, clear, size }: Grid): Cell[] {
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const list: Cell[] = [];
  const rows = Math.floor(reach[1] / gap[1]);
  const cols = Math.ceil(reach[0] / gap[0]);
  for (let row = -rows; row <= rows; row++) {
    for (let col = -cols; col <= cols; col++) {
      const x = (col + (row % 2 ? 0.5 : 0)) * gap[0];
      const y = row * gap[1];
      const fromText = clamp((Math.hypot(x / clear[0], y / clear[1]) - 1) / 0.3);
      const out = Math.hypot(x / reach[0], y / reach[1]);
      const fromEdge = clamp((1 - out) / 0.25);
      const fade = Math.round(fromText * fromEdge * 100) / 100;
      if (fade < 0.35) continue;
      list.push({ x, y, size, fade, only: "desktop" });
    }
  }
  return list;
}
const DESKTOP_CELLS = cells(GRID);

// On phones, placed by hand all over the narrow screen: [x, y, size], in the
// stage's unit, from its middle. Uneven on purpose: tiny ones crowd big ones,
// a few are far off on their own, three of them partly off the screen, and there
// are gaps between. The text is about 32 wide
// and 5 tall, and the screen 43 wide; the prints are drawn 1.28 times as big
// (styles.css).
const PHONE_SPOTS: [number, number, number][] = [
  // Above the text: a bunch on the right, and a big one on the left.
  [12, -8.6, 6.4],
  [18, -7, 2.6],
  [6.2, -5.8, 2.4],
  [-14.4, -8.4, 5.6],
  [-20.8, -21.6, 5.2],
  [-11.4, -16.4, 2.2],
  [7.4, -26.2, 4.4],
  [0.4, -14, 3],
  [17.4, -16.4, 2.6],
  // Below it: a pair on the left, a pair on the right, and a few on their own.
  [-9.6, 8.2, 4.6],
  [-4.2, 5.8, 2.4],
  [21.4, 8.6, 2.6],
  [12, 13.8, 5.6],
  [7, 10.4, 2.4],
  [-13, 15.4, 2.6],
  [-20.4, 22.6, 5.4],
  [6, 24.8, 3.6],
];
const PHONE_CELLS = PHONE_SPOTS.map(([x, y, size]): Cell => ({ x, y, size, fade: 1, only: "phone" }));

// Random, but the same every time for a seed, so the server and the browser
// draw the same ones (mulberry32).
function randomFrom(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The spots the shapes use: one in each direction from the text, so they're all
// around it, at any distance, some with one or two more right beside them.
function scatter(all: Cell[], { gap, reach }: Grid, seed: number): Cell[] {
  const random = randomFrom(seed);
  const turn = random();
  const picked: Cell[] = [];
  const far = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y);
  const any = (from: Cell[]) => from[Math.floor(random() * from.length)];
  GROUPS.forEach((size, i) => {
    const open = all.filter((cell) => picked.every((other) => far(cell, other) > gap[0] * 1.6));
    // How far round from this one's direction each spot is, 0 to 0.5 of a turn.
    const direction = (turn + (i + random() * 0.6) / GROUPS.length) % 1;
    const off = ({ x, y }: Cell) => {
      const d = Math.abs(Math.atan2(y / reach[1], x / reach[0]) / (2 * Math.PI) + 0.5 - direction);
      return Math.min(d, 1 - d);
    };
    // None that way (the text): anywhere there's room.
    const near = open.filter((cell) => off(cell) < 0.4 / GROUPS.length);
    if (!open.length) return;
    const group = [any(near.length ? near : open)];
    while (group.length < size) {
      const beside = open.filter(
        (cell) => !group.includes(cell) && group.some((other) => far(cell, other) < gap[0] * 1.05),
      );
      if (!beside.length) break;
      group.push(any(beside));
    }
    picked.push(...group);
  });
  return picked;
}

// The same spots, popping in one by one in a random order: each at a random
// moment of its own share of POPS, so some come close together and others after
// a wait.
function popped(cells: Cell[], seed: number): (Cell & { delay: number })[] {
  const random = randomFrom(seed);
  return (["desktop", "phone"] as const).flatMap((only) => {
    const own = cells.filter((cell) => cell.only === only);
    const turns = own.map((_, i) => ({ i, at: random() })).sort((a, b) => a.at - b.at);
    const delays: number[] = [];
    turns.forEach(({ i }, turn) => (delays[i] = Math.round(((turn + random()) / own.length) * POPS[only])));
    return own.map((cell, i) => ({ ...cell, delay: delays[i] }));
  });
}

// How it plays: by the clock, from when it's in view, going through `t` from 0 to 1
// (STEPS). Everything comes and goes on its own time once it's called (the
// transitions in styles.css). Nothing is pinned and the page never changes length
// or moves by itself, so scrolling on past it is always free, done or not.
// - The first line comes in when it's START of the way up the screen.
// - Up to WORDS_END each word gets an equal turn: it comes in as its images pop up
//   around it, and they pop out just before the next word's. Then the last
//   line comes in with only its shapes around it, leaving the rest to read it.
// - The text is grey, but for the word whose turn it is, which is blue until
//   the next one comes in. With the last line, all of it turns blue, as a
//   light like the logo's crosses it (lib/shine.ts).
// It only plays while it's in view. Scrolled past either way before it's done, however
// fast, it waits where it was (`reached`) and carries on when it's back. Links to
// something below it go by without setting it off (lib/taglinePass.ts).
// It plays once a visit, wherever on the site it goes in between, until the page is
// reloaded: then it stays as it is.
// On phones and touch screens (TOUCH) a swipe can go past all of it at once, so the
// first one to get here comes to rest with the tagline in the middle of the screen,
// by the browser's own scroll snapping (html[data-tagline-snap] in styles.css). The
// next goes on freely.
const WORDS_END = 0.62;
const TURN = WORDS_END / TAGLINE_WORDS.length;
const ENTER = 0.06; // when in its turn a word and its images come in,
const LEAVE = 0.96; // and when the images go
const LAST_AT = WORDS_END + ENTER * TURN; // when the last line comes in
// How far up the screen the first line is when it starts, in %. Further where nothing
// brings it to rest in the middle, so that all the images around it are in view.
const START = { desktop: 35, touch: 25 };
// And how near the top of the screen it stops, in %, or starts when it's scrolled up to.
const STOP = 20;
// In ms.
const LEAD = 350; // from the first line to the first word
const WORD_TIME = 700; // how long a word's images are up
const GAP = 110; // from those going to the next word
const LAST_GAP = 320; // from the last images going to the last line, for a breath before it
const TOUCH_SHINE = 2400; // the light over the last line on TOUCH, a little quicker than on desktop
// What it goes through: each `t` (see above), and how long after the one before.
const STEPS = [
  ...TAGLINE_WORDS.flatMap((_, w) => [
    { t: (w + ENTER) * TURN, after: w ? GAP : LEAD },
    { t: (w + LEAVE) * TURN, after: WORD_TIME },
  ]),
  { t: LAST_AT, after: LAST_GAP },
];
// The last line's shapes take the browser a moment to draw, which would hold up the
// light. So they're drawn ahead, unseen, this long after this step: a word's images
// are up by then, and nothing else is starting.
const DRAW_AHEAD = { step: 4, after: 480 };

// How many of STEPS it has been through. Outside the component, which starts over each
// time the home page comes back.
let reached = 0;

type Placed = {
  key: string;
  asset: TaglineAsset;
  slot: Slot;
  order: number;
  from: number;
  to: number;
};

// Each image with its spot, its place in its set's order, and the stretch of
// `t` it's up for. The last line has none.
function place(assets: TaglineAsset[]): Placed[] {
  const sets = TAGLINE_WORDS.map((word) => assets.filter((asset) => asset.word === word));
  return sets.flatMap((set, w) =>
    WORD_SLOTS[w].slice(0, set.length).map((slot, order) => ({
      key: set[order].id,
      asset: set[order],
      slot,
      order,
      from: (w + ENTER) * TURN,
      to: (w + LEAVE) * TURN,
    })),
  );
}

// The last line's shapes, which come in with it and stay: the logos taking turns,
// some in the pale yellow and pink of the about page's waves (Waves.tsx). Two in
// five are the logo's halftone print (public/assets/tagline/halftone, made by
// scripts/halftone-logos.mjs).
const isHalftone = (n: number) => n % 5 === 1 || n % 5 === 3;
const LOGOS = ["burst", "sparkles"];
const COLORS = ["", "-yellow", "", "-pink", "", "-yellow", "-pink"];
// 59: a seed that spreads them evenly all around.
const SHAPES = popped([...scatter(DESKTOP_CELLS, GRID, 59), ...PHONE_CELLS], 1).map((cell, n) => ({
  ...cell,
  y: Math.min(cell.y, LOWEST),
  src: `/assets/tagline/${isHalftone(n) ? "halftone/" : ""}${LOGOS[n % LOGOS.length]}${COLORS[n % COLORS.length]}.svg`,
}));

// A slight parallax between the last line's shapes and the text, as the tagline
// comes and goes: each drifts by its own share of the scroll, the prints with the
// text or just ahead of it, the others further ahead. None lags behind it, or
// the lowest would be cut off by the bottom of the hero on the way out.
// It's a scroll-driven animation in styles.css (tagline-drift): from here
// they'd trail the scroll and jitter.
const depth = (n: number) => (isHalftone(n) ? (n % 3) * -0.015 : -0.06 - (n % 3) * 0.025);

// An image in its frame: the showcase cards' frames, without their buttons and
// company pills, the caption where the pill would be (the zine and merch have
// no room for one).
function AssetFrame({ asset }: { asset: TaglineAsset }) {
  const { frame, src, caption } = asset;
  if (frame === "image") {
    const cover = { src, caption };
    return <CoverFrame covers={[cover]} active={cover} lazy />;
  }
  return (
    <div className={`media-frame media-frame-${frame}`}>
      {(frame === "video" || frame === "site") && (
        <img className="media-frame-art" src={`/assets/frames/${frame}.webp`} alt="" loading="lazy" decoding="async" draggable={false} />
      )}
      <div className="media-screen">
        <img className="slide-media" src={src} alt="" loading="lazy" decoding="async" draggable={false} />
      </div>
      {caption && frame !== "zine" && frame !== "merch" && (
        <div className="media-tags">
          <span className="media-year">{caption}</span>
        </div>
      )}
    </div>
  );
}

// Under the cards and above the directory: the sentence, with small images of
// the work coming and going around it, then shapes around the last line.
export function TaglineBelow({ assets }: { assets: TaglineAsset[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLSpanElement>(null);
  const words = useRef<(HTMLSpanElement | null)[]>([]);
  const last = useRef<HTMLSpanElement>(null);
  const images = useRef(new Map<string, HTMLDivElement>());
  const shapes = useRef<HTMLDivElement>(null);
  const placed = useMemo(() => place(assets), [assets]);
  // Cuts short the light crossing the text; set from when it all turns blue.
  const endShine = useRef<(() => void) | null>(null);

  // Sets each piece and image to how it is at `t`.
  const draw = (started: boolean, t: number) => {
    const show = (node: HTMLElement | null | undefined, on: boolean) => node?.toggleAttribute("data-shown", on);
    const light = (node: HTMLElement | null, on: boolean) => node?.toggleAttribute("data-lit", on);
    const cameIn = (w: number) => t >= (w + ENTER) * TURN;
    const done = t >= LAST_AT;
    const pieces = [first.current, ...words.current, last.current].filter((node) => node !== null);
    const turning = done && !endShine.current;
    // What each piece is now, for the light to turn blue as it passes.
    const colors = turning ? pieces.map((node) => getComputedStyle(node).color) : [];
    if (!done) {
      endShine.current?.();
      endShine.current = null;
    }
    show(first.current, started);
    light(first.current, done);
    words.current.forEach((node, w) => {
      show(node, cameIn(w));
      light(node, done || (cameIn(w) && !cameIn(w + 1)));
    });
    show(last.current, done);
    light(last.current, done);
    if (turning) endShine.current = shineText(pieces, colors, matchMedia(TOUCH).matches ? TOUCH_SHINE : undefined);
    for (const { key, from, to } of placed) show(images.current.get(key), t >= from && t < to);
    show(shapes.current, done);
  };

  // The images wait for the intro, then all load, ahead of the scroll reaching
  // them, so none pops up empty. Not the ones this size of screen never shows.
  const revealed = useIntroRevealed();
  useEffect(() => {
    if (!revealed) return;
    // A moment later, out of the way of everything else that starts then.
    const timer = window.setTimeout(() => {
      stage.current?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => {
        if (img.getClientRects().length > 0) img.loading = "eager";
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [revealed, assets]);

  // Playing it through. Before paint, so it's as it was left when the page comes back.
  useLayoutEffect(() => {
    const box = stage.current;
    const line = first.current;
    if (!box || !line) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const done = () => reduced || reached >= STEPS.length;
    const snap = (on: boolean) => document.documentElement.toggleAttribute("data-tagline-snap", on);
    let timer = 0;
    let drawing = 0;
    let still = 0;
    let started = reached > 0;
    let inView = false;
    let passing = false; // on the way to something below it

    // How it is at `t`, straight away: nothing popping in, and no light.
    const jumpTo = (t: number) => {
      if (t >= LAST_AT) endShine.current ??= () => {};
      box.toggleAttribute("data-instant", true);
      draw(true, t);
      void box.offsetHeight; // apply it before transitions are back
      box.removeAttribute("data-instant");
    };

    const pause = () => {
      window.clearTimeout(timer);
      timer = 0;
    };
    const next = () => {
      timer = window.setTimeout(() => {
        timer = 0;
        draw(true, STEPS[reached].t);
        if (reached === DRAW_AHEAD.step) {
          window.clearTimeout(drawing);
          drawing = window.setTimeout(() => shapes.current?.toggleAttribute("data-drawn", true), DRAW_AHEAD.after);
        }
        reached += 1;
        if (!done()) next();
      }, STEPS[reached].after);
    };
    const play = () => {
      if (timer || !inView || passing || done()) return;
      if (!started) draw(true, 0);
      started = true;
      next();
    };

    const reading = new IntersectionObserver(
      (entries) => {
        inView = entries[entries.length - 1].isIntersecting;
        if (inView) play();
        else pause();
      },
      { rootMargin: `-${STOP}% 0px -${matchMedia(TOUCH).matches ? START.touch : START.desktop}% 0px` },
    );
    // Until the page has been still for this long, in ms.
    const passFor = (ms: number) => {
      window.clearTimeout(still);
      still = window.setTimeout(() => {
        passing = false;
        window.removeEventListener("scroll", onPassing);
        if (!started) snap(true);
        play();
      }, ms);
    };
    const onPassing = () => passFor(200);
    // Once it's playing, the next touch is free to go anywhere (with a mouse, once
    // it's done, as a wheel's own momentum looks like the next scroll). Not as it
    // ends: the browser goes over the whole page for this, and would hold up the light.
    const onTouch = () => started && snap(false);
    const onWheel = () => done() && snap(false);
    // While it plays, Safari often drops the click that follows a tap (the menu's,
    // say). So a tap on a link or button then is clicked from here.
    let tap = { x: 0, y: 0, at: 0 };
    const onTapStart = (e: TouchEvent) => {
      const { clientX: x, clientY: y } = e.touches[0];
      tap = { x, y, at: e.touches.length > 1 ? 0 : e.timeStamp };
    };
    const onTapEnd = (e: TouchEvent) => {
      if (!timer || !e.cancelable || e.timeStamp - tap.at > 400) return;
      const { clientX, clientY } = e.changedTouches[0];
      if (Math.hypot(clientX - tap.x, clientY - tap.y) > 10) return;
      const target = (e.target as Element).closest<HTMLElement>("a[href], button");
      if (!target) return;
      e.preventDefault(); // or it could be clicked twice
      target.click();
    };

    const release = onPassTagline(() => {
      if (done()) return;
      pause();
      passing = true;
      snap(false);
      window.addEventListener("scroll", onPassing, { passive: true });
      passFor(600); // it can take a moment to set off
    });

    if (done()) jumpTo(1);
    else if (started) jumpTo(STEPS[reached - 1].t);
    else snap(true);
    reading.observe(line);
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTapStart, { passive: true });
    window.addEventListener("touchend", onTapEnd, { passive: false });
    return () => {
      release();
      pause();
      window.clearTimeout(drawing);
      window.clearTimeout(still);
      window.removeEventListener("scroll", onPassing);
      snap(false);
      reading.disconnect();
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTapStart);
      window.removeEventListener("touchend", onTapEnd);
    };
  }, [placed]);

  return (
    <div className="tagline-below">
      <div className="tagline-below-stage" ref={stage}>
        <div className="tagline-shapes" ref={shapes} aria-hidden="true">
          {SHAPES.map(({ x, y, size, fade, delay, only, src }, n) => (
            <div
              key={`${only} ${x} ${y}`}
              className="tagline-logo"
              data-only={only}
              data-halftone={isHalftone(n) || undefined}
              style={{ "--x": x, "--y": y, "--w": size, "--fade": fade, "--delay": `${delay}ms`, "--depth": depth(n) } as CSSProperties}
            >
              <img src={src} alt="" loading="lazy" decoding="async" draggable={false} />
            </div>
          ))}
        </div>
        <div className="tagline-assets" aria-hidden="true">
          {placed.map(({ key, asset, slot, order }) => (
            <div
              key={key}
              ref={(node) => {
                if (node) images.current.set(key, node);
                else images.current.delete(key);
              }}
              className="tagline-asset"
              data-frame={asset.frame}
              data-only={!slot.at ? "phone" : !slot.phone ? "desktop" : undefined}
              style={
                {
                  "--order": order,
                  "--ratio": asset.ratio,
                  "--x": slot.at?.[0],
                  "--y": slot.at?.[1],
                  "--w": slot.at?.[2],
                  "--phone-x": slot.phone?.[0],
                  "--phone-y": slot.phone?.[1],
                } as CSSProperties
              }
            >
              <AssetFrame asset={asset} />
            </div>
          ))}
        </div>
        <p className="tagline-below-text">
          <span className="tagline-line tagline-piece" ref={first}>
            We get the world rooting for you through
          </span>
          <span className="tagline-line">
            {TAGLINE_WORDS.map((word, w) => (
              <Fragment key={word}>
                {w > 0 ? " " : null}
                <span
                  className="tagline-word tagline-piece"
                  ref={(node) => {
                    words.current[w] = node;
                  }}
                >
                  {word},
                </span>
              </Fragment>
            ))}
          </span>
          <span className="tagline-line tagline-piece" ref={last}>
            &amp; whatever else it takes.
          </span>
        </p>
      </div>
    </div>
  );
}
