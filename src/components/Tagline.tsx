"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { TAGLINE_WORDS, type TaglineAsset } from "../data/tagline";
import { useIntroRevealed } from "../lib/intro";
import { shineText } from "../lib/shine";
import { onSkipTagline, skipTagline } from "../lib/taglineSkip";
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

// How it plays. The scroll only says when: everything comes and goes on its
// own time once it's called (the transitions in styles.css), so wherever the
// scroll stops, nothing is left halfway.
// - The first line comes in when it's FIRST_AT of the way down the screen, on
//   its way up to the middle, where it pins (.tagline-below-pin is sticky).
// - Once it's pinned, `t` runs 0 to 1 over the scroll it's pinned for. Up to
//   WORDS_END each word gets an equal turn: it comes in as its images pop up
//   around it, and they pop out just before the next word's. Then the last
//   line comes in with only its shapes around it, leaving the rest to read it.
// - The text is grey, but for the word whose turn it is, which is blue until
//   the next one comes in. With the last line, all of it turns blue, as a
//   light like the logo's crosses it (lib/shine.ts).
// It plays once a visit, wherever on the site it goes in between (playedOnce,
// until the page is reloaded): then it stays as it is, and the pinned stretch is
// taken out of the page (cut and remove, in the effect), so scrolling back up
// past it is ordinary scrolling. Going down past it again, there's a short
// stretch back (restore), so it lets go as smoothly as the first time. Links to something below it skip it
// (lib/taglineSkip.ts), which doesn't count: it's set back to play once it's
// below the screen again (rearm).
// On phones and touch screens (TOUCH) nothing is pinned and the page never changes
// length or moves by itself: that fights a finger's scroll. The first swipe to get
// here comes to rest with the tagline in the middle of the screen, by the
// browser's own scroll snapping (html[data-tagline-snap] in styles.css), and it
// plays by the clock from when it's in view (TOUCH_STEPS). Until it's done the page
// ends right there (hold), so there's nowhere further to scroll, however hard the
// swipe. The rest then goes back under it, out of sight, which moves nothing.
const STILL = 160; // ms without scrolling that count as stopped
const FIRST_AT = 0.85;
const WORDS_END = 0.62;
const TURN = WORDS_END / TAGLINE_WORDS.length;
const ENTER = 0.06; // when in its turn a word and its images come in,
const LEAVE = 0.96; // and when the images go
const LAST_AT = WORDS_END + ENTER * TURN; // when the last line comes in
// However fast the scroll, it plays no faster than this, in ms: a word's turn,
// and the last line before the page moves on. The page stays pinned until it's
// done: when the scroll gets ahead of it, the page gets longer, and shrinks back
// bit by bit while the last line is up. All in small steps, never a jump back,
// since the scrollbar shows them.
const WORD_TIME = 450;
const LAST_TIME = 1000;
// On TOUCH, in ms.
const TOUCH_LEAD = 350; // from the first line to the first word
const TOUCH_WORD = 700; // how long a word's images are up
const TOUCH_GAP = 110; // from those going to the next word
const TOUCH_LAST = 320; // from the last images going to the last line, for a breath before it
const TOUCH_HOLD = 500; // from the last line coming in to the page being free to go on
const TOUCH_SHINE = 2400; // the light over the last line, a little quicker than on desktop
// What it goes through there: each `t` (see above), and how long after the one before.
const TOUCH_STEPS = [
  ...TAGLINE_WORDS.flatMap((_, w) => [
    { t: (w + ENTER) * TURN, after: w ? TOUCH_GAP : TOUCH_LEAD },
    { t: (w + LEAVE) * TURN, after: TOUCH_WORD },
  ]),
  { t: LAST_AT, after: TOUCH_LAST },
  { t: 1, after: TOUCH_HOLD },
];
// The last line's shapes take the browser a moment to draw, which would hold up the
// light. So they're drawn ahead, unseen, this long after this step: a word's images
// are up by then, and nothing else is starting.
const TOUCH_DRAW = { step: 4, after: 480 };
// Pinned scroll past what it's played over, so a quick one can't run out of it,
// in screens. Part of --tagline-scroll in styles.css.
const TAIL = 1.5;
const ROOM = 1; // there's always at least this much of it ahead, in screens
const CATCH_UP = 120; // ms: about how fast it lets go of scroll it got ahead by, turning back
// The least it eases off over when it lets go, in screens: --release in
// styles.css. A quick scroll makes it longer.
const RELEASE = 0.45;
// And over how much it slows to a stop as it pins, either side of the spot, in
// screens: --catch in styles.css. It starts playing once it's still.
const CATCH = 0.2;

// Outside the component, which starts over each time the home page comes back.
let playedOnce = false;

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
  const track = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLSpanElement>(null);
  const words = useRef<(HTMLSpanElement | null)[]>([]);
  const last = useRef<HTMLSpanElement>(null);
  const images = useRef(new Map<string, HTMLDivElement>());
  const shapes = useRef<HTMLDivElement>(null);
  const placed = useMemo(() => place(assets), [assets]);
  // Kept past the effect, so images published while the page is open come in
  // as they should be, without the scroll playing again.
  const played = useRef(false);
  const skipped = useRef(false); // and that was by a link, not by playing it through
  // Cuts short the light crossing the text; set from when it all turns blue.
  const endShine = useRef<(() => void) | null>(null);
  const at = useRef(0); // how far through it has played
  const grown = useRef(0); // px added to the pinned stretch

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
      track.current?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => {
        if (img.getClientRects().length > 0) img.loading = "eager";
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [revealed, assets]);

  // Playing it through, and then taking the pinned stretch out of the page.
  // Before paint, so it can be skipped by a page change that lands past it.
  useLayoutEffect(() => {
    const el = track.current;
    const box = pin.current;
    const hero = el?.closest<HTMLElement>(".hero");
    if (!el || !box || !hero) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // How it ends up, straight away: nothing popping in, and no light.
    const drawEnd = () => {
      endShine.current ??= () => {};
      box.toggleAttribute("data-instant", true);
      draw(true, 1);
      void box.offsetHeight; // apply it before transitions are back
      box.removeAttribute("data-instant");
    };

    if (matchMedia(TOUCH).matches) {
      const line = first.current;
      if (!line) return;
      // Kept at 0 even if the window is widened past where styles.css has it so.
      hero.style.setProperty("--tagline-scroll", "0px");
      const snap = (on: boolean) => document.documentElement.toggleAttribute("data-tagline-snap", on);
      let timer = 0;
      let step = 0;
      let drawing = 0;
      let started = false;
      let seen = false; // on screen since it was skipped

      const pause = () => {
        window.clearTimeout(timer);
        timer = 0;
      };
      // Ends the page with the tagline in the middle of the screen, cutting off what's
      // below it on <main>, which outlives this page, and setting the footer aside.
      const main = el.closest("main");
      const footer = document.querySelector(".site-footer");
      let held = false;
      const measure = () => {
        if (!main || !held) return;
        const { top, height } = box.getBoundingClientRect();
        const middle = Math.round(top + height / 2 - main.getBoundingClientRect().top);
        main.style.setProperty("--held", `${middle}px`);
      };
      const hold = (on: boolean) => {
        held = on;
        measure();
        main?.toggleAttribute("data-held", on);
        footer?.toggleAttribute("data-held", on);
      };
      const resized = new ResizeObserver(measure);
      resized.observe(hero);
      // Something below it reached another way (a keyboard, a screen reader).
      const onFocus = (e: FocusEvent) => {
        if (held && (e.target as Element).closest(".launches, .site-footer")) skipTagline();
      };
      const end = () => {
        pause();
        hold(false);
        played.current = true;
        if (!skipped.current) playedOnce = true;
      };
      const next = () => {
        timer = window.setTimeout(() => {
          draw(true, TOUCH_STEPS[step].t);
          if (step === TOUCH_DRAW.step) {
            window.clearTimeout(drawing);
            drawing = window.setTimeout(() => shapes.current?.toggleAttribute("data-drawn", true), TOUCH_DRAW.after);
          }
          step += 1;
          if (step < TOUCH_STEPS.length) next();
          else end();
        }, TOUCH_STEPS[step].after);
      };
      // The rest of it at once, for when it's skipped or scrolled away from.
      const finish = () => {
        end();
        snap(false);
        endShine.current ??= () => {};
        draw(true, 1);
      };

      // Plays while the text is in the upper three quarters of the screen. Off the
      // top, it's done; back down below, it waits to carry on.
      const reading = new IntersectionObserver(
        (entries) => {
          if (played.current) return;
          const { isIntersecting, boundingClientRect } = entries[entries.length - 1];
          if (!isIntersecting) {
            if (boundingClientRect.top < 0) finish();
            else pause();
            return;
          }
          if (timer) return;
          if (!started) draw(true, 0);
          started = true;
          next();
        },
        { rootMargin: "0px 0px -25% 0px" },
      );
      // Back below the screen: ready to stop a swipe again, and from the start if
      // it was only skipped.
      const around = new IntersectionObserver((entries) => {
        const { isIntersecting, boundingClientRect } = entries[entries.length - 1];
        if (isIntersecting) {
          seen = true;
          return;
        }
        if (boundingClientRect.top < 0) return;
        if (skipped.current && seen) {
          played.current = skipped.current = started = false;
          step = 0;
          draw(false, 0);
        }
        if (!played.current) {
          snap(true);
          hold(true);
        }
      });
      // Once it's done, the next touch is free to go anywhere. Not as it ends: the
      // browser goes over the whole page for this, and would hold up the light.
      const onTouch = () => played.current && snap(false);
      // While it plays, Safari often drops the click that follows a tap, and the menu
      // is the way past it. So a tap on a link or button then is clicked from here.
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

      const release = onSkipTagline(() => {
        if (played.current) return;
        skipped.current = true;
        seen = false;
        const { top, bottom } = box.getBoundingClientRect();
        if (bottom > 0 && top < window.innerHeight) {
          seen = true;
          finish();
          return;
        }
        end();
        snap(false);
        drawEnd();
      });

      if (playedOnce || reduced) {
        played.current = true;
        drawEnd();
      } else if (played.current) draw(true, 1);
      else {
        snap(true);
        hold(true);
      }
      reading.observe(line);
      around.observe(box);
      window.addEventListener("touchstart", onTouch, { passive: true });
      window.addEventListener("wheel", onTouch, { passive: true });
      window.addEventListener("touchstart", onTapStart, { passive: true });
      window.addEventListener("touchend", onTapEnd, { passive: false });
      document.addEventListener("focusin", onFocus);
      return () => {
        release();
        pause();
        window.clearTimeout(drawing);
        snap(false);
        hold(false);
        resized.disconnect();
        reading.disconnect();
        around.disconnect();
        window.removeEventListener("touchstart", onTouch);
        window.removeEventListener("wheel", onTouch);
        window.removeEventListener("touchstart", onTapStart);
        window.removeEventListener("touchend", onTapEnd);
        document.removeEventListener("focusin", onFocus);
      };
    }

    let frame = 0;
    let timer = 0;
    let stretched = hero.style.getPropertyValue("--tagline-scroll") !== "0px"; // is any of the pinned stretch left
    const caught = reduced ? 0 : Math.round(CATCH * window.innerHeight);
    el.style.setProperty("--catch", `${caught}px`);
    el.toggleAttribute("data-catch", stretched && !reduced);

    // Where the block is. The track's top goes on up past the pin's spot
    // (`stuck`) while it's pinned: `scrolled` is by how much, out of `pinned`.
    const measure = () => {
      const vh = window.innerHeight;
      const { top, bottom, height } = box.getBoundingClientRect();
      const stuck = (vh - height) / 2;
      return {
        vh,
        top,
        bottom,
        height,
        stuck,
        scrolled: stuck - el.getBoundingClientRect().top,
        pinned: el.offsetHeight - box.offsetHeight,
      };
    };

    // Moves the page, and tells the scroll listeners now, not a frame later,
    // so the sky's parallax moves with it.
    const moveTo = (y: number) => {
      if (Math.abs(y - window.scrollY) < 1) return;
      window.scrollTo({ top: y, behavior: "instant" });
      window.dispatchEvent(new Event("scroll"));
    };

    // What lets go of the tagline well, in px of pinned stretch: enough behind
    // it that the cards above stay off the screen, and enough ahead for the
    // directory to come in from under it. `speed` is the scroll's, in px a ms:
    // the faster, the longer it eases off.
    const rest = (speed: number) => {
      const { vh, stuck, height } = measure();
      const release = Math.min(0.8 * vh, Math.max(RELEASE * vh, speed * 120));
      const under = hero.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom;
      return {
        release,
        behind: Math.max(stuck, caught),
        ahead: Math.max(release, vh - (stuck + height + under) + 20),
      };
    };
    const stretch = (px: number) => hero.style.setProperty("--tagline-scroll", `${px}px`);

    // Cuts the pinned stretch down to that. While it's pinned none of this can
    // be seen; past it, the page moves by as much, so nothing does either.
    const cut = (speed: number) => {
      const { scrolled, pinned } = measure();
      const { release, behind, ahead } = rest(speed);
      const length = Math.round(behind + ahead);
      // Before the page gets shorter, which can itself move the scroll.
      const y = window.scrollY + (scrolled >= pinned ? length - pinned : Math.min(0, behind - scrolled));
      stretch(length);
      el.style.setProperty("--release", `${Math.round(release)}px`);
      el.toggleAttribute("data-release", !reduced);
      el.toggleAttribute("data-catch", !reduced);
      moveTo(y);
      stretched = true;
    };

    // The rest of it goes once the tagline is off the top of the screen and
    // the scrolling has stopped, when nothing above the directory shows.
    const remove = () => {
      stretched = false;
      const before = hero.getBoundingClientRect().bottom;
      stretch(0);
      el.removeAttribute("data-release");
      el.removeAttribute("data-catch");
      if (before < window.innerHeight) moveTo(window.scrollY + hero.getBoundingClientRect().bottom - before);
    };
    // Scrolled back up until it's below the screen: just enough of a stretch to
    // let go of it smoothly on the way down again.
    const restore = () => {
      const release = Math.round(RELEASE * window.innerHeight);
      stretch(release);
      el.style.setProperty("--release", `${release}px`);
      el.toggleAttribute("data-release", true);
      el.toggleAttribute("data-catch", true);
      stretched = true;
    };
    // The same after it was skipped: back to how it was before it played.
    const rearm = () => {
      window.removeEventListener("scroll", wait);
      hero.style.removeProperty("--tagline-scroll");
      el.removeAttribute("data-release");
      el.toggleAttribute("data-catch", !reduced);
      stretched = true;
      played.current = skipped.current = false;
      at.current = grown.current = 0;
      last = doneAt = speed = quickest = extra = 0;
      seen = null;
      draw(false, 0);
      listen();
    };
    // Below the screen; or at the top of the page, where on a tall window some
    // of the stage still shows, too low for the first line to have come in.
    const below = () => {
      const { vh, top, height } = measure();
      return top > vh || (window.scrollY < 2 && top + height / 2 >= FIRST_AT * vh);
    };
    let from = window.scrollY;
    const wait = () => {
      window.clearTimeout(timer);
      // Only on the way up: a link's scroll down past it, already under way,
      // would end up in the wrong place.
      const up = window.scrollY < from;
      from = window.scrollY;
      if (up && (skipped.current || (!stretched && !reduced)) && below()) {
        if (skipped.current) rearm();
        else restore();
        return;
      }
      if (!stretched) return;
      timer = window.setTimeout(() => {
        if (measure().bottom < 0) remove();
      }, STILL);
    };
    const waitToRemove = () => {
      from = window.scrollY;
      window.addEventListener("scroll", wait, { passive: true });
      wait();
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0; // or it couldn't start again
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
    const finish = (speed: number) => {
      played.current = true;
      if (!skipped.current) playedOnce = true;
      stop();
      draw(true, 1);
      cut(speed);
      waitToRemove();
    };

    let last = 0; // the last frame's time while it's playing, else 0
    let doneAt = 0; // when the last line came in
    let settling = { behind: 0, ahead: 0 }; // the pinned stretch then, either side of the scroll
    let seen: number | null = null; // how far it was scrolled last time
    let speed = 0;
    let quickest = 0; // the most that's been since the last line came in
    let extra = 0; // px of scroll to leave out, that it had got ahead by
    const tick = (now: number) => {
      frame = 0;
      if (played.current) return;
      const { vh, top, height, scrolled, pinned } = measure();
      // Past it all in one go (the End key, the scrollbar): nothing to hold.
      if (scrolled >= pinned) {
        finish(0);
        return;
      }
      const elapsed = last ? Math.min(now - last, 50) : 16;
      const moved = seen === null ? 0 : scrolled - seen;
      speed += (Math.max(0, moved) / elapsed - speed) * 0.3;
      let playing = true;

      if (doneAt) {
        // The last line is up: the stretch settles to what it's cut to at the end.
        const p = Math.min(1, (now - doneAt) / LAST_TIME);
        if (p === 1 || moved < -1) {
          finish(speed);
          return;
        }
        // Along a set path, whatever the scroll does meanwhile, or the two would
        // shake the scrollbar between them.
        const left = 1 - p * p * (3 - 2 * p);
        quickest = Math.max(quickest, speed);
        const { behind, ahead } = rest(quickest);
        // Room so a quick scroll can't outrun it.
        const enough = Math.max(ahead, Math.min(quickest * 200, 1.2 * vh));
        const to = behind + (settling.behind - behind) * left;
        const y = window.scrollY + to - scrolled;
        stretch(to + enough + Math.max(0, settling.ahead - enough) * left);
        moveTo(y);
      } else {
        const length = pinned - grown.current - TAIL * vh; // what the whole of `t` is played over
        if (scrolled <= caught) extra = 0;
        // Turned back: straight away from what's showing, not first through
        // whatever the scroll got ahead by.
        else if (moved < -1) extra += Math.max(0, scrolled - moved - caught - extra - at.current * length);
        const target = Math.min(1, Math.max(0, (scrolled - caught - extra) / length));
        at.current =
          reduced || target < at.current ? target : Math.min(target, at.current + (elapsed / WORD_TIME) * TURN);
        draw(top + height / 2 < FIRST_AT * vh, at.current); // the text is in the middle
        if (at.current >= LAST_AT) {
          if (reduced) {
            finish(speed);
            return;
          }
          doneAt = now;
        }
        const short = ROOM * vh - (pinned - scrolled);
        if (extra > 0) {
          const some = extra < 2 ? extra : extra * (1 - Math.exp(-elapsed / CATCH_UP));
          const drop = Math.min(some, scrolled - caught);
          const shrink = Math.min(grown.current, drop);
          extra -= drop;
          grown.current -= shrink;
          const y = window.scrollY - drop;
          if (shrink) stretch(pinned - shrink);
          moveTo(y);
        } else if (short > 0) {
          grown.current += short;
          stretch(pinned + short);
        }
        if (doneAt) {
          const { scrolled, pinned } = measure();
          settling = { behind: scrolled, ahead: pinned - scrolled };
          // It's long since still, and the animation would run a frame behind
          // the changing height, nudging it. Back with the cut.
          el.removeAttribute("data-catch");
        }
        playing = at.current < target || extra > 0 || doneAt > 0;
      }
      seen = measure().scrolled;
      last = playing ? now : 0;
      if (playing) request();
    };
    const request = () => {
      frame ||= requestAnimationFrame(tick);
    };
    const listen = () => {
      window.addEventListener("scroll", request, { passive: true });
      window.addEventListener("resize", request);
      request();
    };

    const release = onSkipTagline(() => {
      if (!played.current) {
        skipped.current = true;
        // Already in view, it plays its way to the end; otherwise it's just
        // there, with nothing popping in as the page goes by.
        const { top, bottom } = box.getBoundingClientRect();
        if (first.current?.hasAttribute("data-shown") && bottom > 0 && top < window.innerHeight) {
          endShine.current ??= () => {}; // no light for a tagline that's skipped
          finish(0);
          return;
        }
        played.current = true;
        stop();
        drawEnd();
        remove();
        waitToRemove();
        return;
      }
      const { top, bottom } = box.getBoundingClientRect();
      if (bottom < 0 || top > window.innerHeight) remove();
    });

    if (playedOnce && !played.current) {
      // Back on the home page, at its top or on the way to a link's anchor.
      played.current = true;
      drawEnd();
      if (reduced) remove();
      else restore();
      waitToRemove();
    } else if (played.current) {
      draw(true, 1);
      waitToRemove();
    } else listen();
    return () => {
      release();
      stop();
      window.clearTimeout(timer);
      window.removeEventListener("scroll", wait);
    };
  }, [placed]);

  // A tall track to scroll through, with the text and the images around it
  // pinned in the middle of the screen while it does. On TOUCH, no taller than they are.
  return (
    <div className="tagline-below" ref={track}>
      <div className="tagline-below-pin" ref={pin}>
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
