"use client";

import { useSyncExternalStore } from "react";
import { shineLogo } from "./shine";

// The page-load intro. Every beat is in ms from the moment the logo and balloons
// have loaded, so the whole sequence can be retimed from this table.
export const INTRO = {
  // 1. Center
  logoPop: 0,
  logoCenterScale: 1.5, // how large the logo is at center, shrinking to 1 on the way up
  phoneLogoCenterScale: 1.3,
  // Where the balloons start: "ring" spaces them evenly around the logo,
  // "scattered" drops them at random near the logo without touching it.
  balloonStart: "scattered" as "ring" | "scattered",
  balloonPop: 200,
  balloonStagger: 55,
  // 2. The logo settles above the tagline while the balloons fly up off the screen.
  lift: 1250,
  liftDuration: 1600,
  // The white gradient rises from below, a little ahead of the logo.
  white: 1600,
  whiteDuration: 1500,
  // It sets off plain white; the pastels along the clouds' edges fade in on the
  // way up and are all there as it settles.
  cloudColor: 1900,
  cloudColorDuration: 1200,
  // 3. Tagline. Starts just before the logo lands so the page never waits on it.
  tagline: 2450,
  // When the page comes alive: the videos play and the slides after them load.
  // That holds the page up for a moment, so on phones it's once the cards are in.
  reveal: 2450,
  socials: 2300, // and the sound toggle, a little before the tagline
  socialsStagger: 70,
  socialsDuration: 760,
  socialsBounceSwings: 2, // fewer, slower swings than the other pops
  // 4. Light crosses the logo as it lands.
  shine: 2650,
  // 5. Thumbnails and menu, just after the tagline, running down the page together.
  content: 2550,
  contentStagger: 110,

  // The bounce on every intro pop.
  bounceSwings: 3.2, // frequency: half-swings per pop. Lower is fewer, slower swings.
  bounceDecay: 0.9, // how fast swings shrink: 0.3 rings on a long time, 1 dies out quickly
  bounceOvershoot: 0.3, // size of the first swing past full size (0.2 = 20%). Must be above 0.
};

// Phones get a much shorter version, with the cards up soon after the logo: people
// there go straight to scrolling. The lift still waits until the last balloon has
// popped in and been seen for a moment. The timing of .hero-bg::after in styles.css goes with it.
const PHONE = typeof window !== "undefined" && matchMedia("(max-width: 899px)").matches;
if (PHONE) {
  Object.assign(INTRO, {
    balloonPop: 80,
    balloonStagger: 30,
    lift: 950,
    white: 1150,
    whiteDuration: 1300,
    cloudColor: 1400,
    cloudColorDuration: 1000,
    tagline: 1750,
    socials: 1950, // once it is clear of these too
    socialsStagger: 50,
    shine: 2250,
    content: 1750, // once the logo is clear of the first card
    contentStagger: 90,
    reveal: 2700,
  });
}

// Sampled into a CSS linear() curve, since a spring can't be written as a bezier.
function buildBounceEasing(bounceSwings: number = INTRO.bounceSwings) {
  if (!CSS.supports("transition-timing-function", "linear(0, 1)")) return "cubic-bezier(0.51, 0.01, 0.17, 0.94)";
  const { bounceDecay, bounceOvershoot } = INTRO;
  const SAMPLES = 60;
  const frequency = bounceSwings * Math.PI;
  const falloff = Math.log(1 / bounceOvershoot) / (Math.PI / frequency) ** bounceDecay;
  // (1 - t^8) lands the last swing exactly on 1.
  const swings = (t: number) =>
    1 - Math.exp(-falloff * t ** bounceDecay) * Math.cos(frequency * t) * (1 - t ** 8);
  // The opening is a cubic ease-out, slowing to a stop at the top of the first swing.
  const firstPeakAt = 1 / bounceSwings;
  const firstPeak = swings(firstPeakAt);
  const at = (t: number) => (t < firstPeakAt ? firstPeak * (1 - (1 - t / firstPeakAt) ** 3) : swings(t));
  const stops = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const t = i / SAMPLES;
    return `${at(t).toFixed(3)} ${(t * 100).toFixed(1)}%`;
  });
  return `linear(${stops.join(", ")})`;
}

// Built on first use, in the browser (CSS.supports isn't there on the server).
let bounceEasing: string | undefined;
let socialsEasing: string | undefined;
// The logo's lift to its place. Exported so the lead balloons (BalloonField.tsx)
// can rise on the same curve.
export const LIFT_CURVE: [number, number, number, number] = [0.45, 0, 0.2, 1];
const LIFT_EASING = `cubic-bezier(${LIFT_CURVE.join(", ")})`;
// Out-circ: quick off the mark, then a long, soft settle.
const WHITE_EASING = "cubic-bezier(0, 0.55, 0.45, 1)";
const ASSET_TIMEOUT = 1500;
// How blurred things start before they fade in and sharpen.
const FADE_BLUR = "0.8rem";
const SCROLL_LOCK = "intro-lock";
// When the logo and the white have both come to rest, and the page is past the
// hold-up of coming alive, so that never lands in someone's first scroll.
const SETTLED = Math.max(INTRO.lift + INTRO.liftDuration, INTRO.white + INTRO.whiteDuration, INTRO.reveal + 100);

const root = () => document.documentElement;

// Runs in the page's <head> (layout.tsx), before anything paints, so nothing
// can show ahead of the intro. It plays on the home page only; the blog and
// about pages open as they are, and so do reduced-motion visitors.
// A reload always starts at the top, where the intro plays, rather than
// wherever the page was scrolled to before. The page can't scroll until the
// intro has settled (see styles.css), so nothing below the hero shows while
// things are still moving into place; the scroll listener catches what the
// lock can't, such as tabbing to a link further down the page.
export const INTRO_BOOT_SCRIPT = `(function () {
  var root = document.documentElement;
  // Temporary, for tracking down logos that vanish on iOS: ?off=blend,shadow
  // switches off one or more rendering features ("Diagnostics" in styles.css).
  var off = (new URLSearchParams(location.search).get("off") || "").match(/[a-z]+/g) || [];
  off.forEach(function (name) { root.classList.add("off-" + name); });
  // How high the clouds sit on this page, as Shell.tsx sets it from then on, so
  // the white that stands in for them (SkySlot) is in its place from the start.
  if (/^\\/(blog|about)\\/?$/.test(location.pathname)) root.dataset.sky = "waves";
  else if (/^\\/blog\\//.test(location.pathname)) root.dataset.sky = "lifted";
  if (location.pathname !== "/") return;
  history.scrollRestoration = "manual";
  window.scrollTo(0, 0);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.dataset.intro = "pending";
  root.classList.add("${SCROLL_LOCK}");
  window.__holdAtTop = function () { window.scrollTo(0, 0); };
  window.addEventListener("scroll", window.__holdAtTop);
})();`;

declare global {
  interface Window {
    __holdAtTop?: () => void;
  }
}

function unlockScroll() {
  root().classList.remove(SCROLL_LOCK);
  if (window.__holdAtTop) window.removeEventListener("scroll", window.__holdAtTop);
}

export const isIntroPending = () => root().dataset.intro === "pending";

// How far the clouds' edge colors have faded in, 0 to 1, for the cloud shader
// (Clouds.tsx) to read as it draws. 1 whenever the intro isn't playing.
let startedAt: number | undefined;
export function introCloudColor() {
  if (isIntroPending()) return 0;
  if (startedAt === undefined) return 1;
  const t = (performance.now() - startedAt - INTRO.cloudColor) / INTRO.cloudColorDuration;
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

// Whether the intro has reached the point where the page comes alive (the
// thumbnails start cycling). Kept here rather than in React state at the top of
// the app, so the reveal only re-renders what reads it: re-rendering the whole
// page at that moment dropped frames while the balloons were rising.
// It has, once data-intro is gone (or was never set, for reduced motion).
const revealListeners = new Set<() => void>();
const isRevealed = () => root().dataset.intro === undefined;
const reveal = () => revealListeners.forEach((listener) => listener());

export function useIntroRevealed() {
  return useSyncExternalStore(
    (listener) => {
      revealListeners.add(listener);
      return () => revealListeners.delete(listener);
    },
    isRevealed,
    // Not yet, on the server: the browser decides once it's running.
    () => false,
  );
}

let assets: Promise<unknown> | undefined;

export function introAssetsReady() {
  // On phones only what the intro opens with holds it up. The cards' images
  // start on their way here too, but one that's slow no longer delays them all.
  if (PHONE && !assets) document.querySelectorAll<HTMLImageElement>(".media-card img").forEach((img) => void img.decode().catch(() => {}));
  const awaited = PHONE ? ".site-logo img, .balloon img" : ".site-logo img, .balloon img, .hero-grid img";
  assets ??= Promise.race([
    Promise.all(
      // The thumbnails too: they first paint mid-intro, and decoding them then
      // stalls the frame the balloons are rising in. Not the slides that are
      // still hidden behind another: they'd only hold the intro up.
      [...document.querySelectorAll<HTMLImageElement>(awaited)]
        .filter((img) => !img.closest('.slide[data-active="false"]'))
        .map((img) => img.decode().catch(() => {})),
    ),
    new Promise((resolve) => setTimeout(resolve, ASSET_TIMEOUT)),
  ]);
  return assets;
}

// Runs `then` `ms` into the intro, by the clock its animations run on. That clock
// only starts with the first frame they're drawn in, which a busy phone can be
// late with; a timeout wouldn't wait for it, and would go off ahead of them.
// Cancel what it returns to call it off.
export function introBeat(el: Element, ms: number, then: () => void) {
  const beat = el.animate(null, { duration: ms });
  beat.onfinish = then;
  return beat;
}

// Uses the individual `scale` property so it never fights a `transform` that
// layout, scroll, or physics already owns on the same element. Opacity finishes
// halfway along the curve so the bounce's dips below 1 never make it flicker.
// It also starts blurred and sharpens as it fades in. Pass `blur: false` for an
// element that has a CSS filter of its own, which the blur would replace.
//
// Each element gets a layer of its own for as long as it pops (from the start of
// its delay). Without one, the blur on a large element such as the main
// thumbnail is repainted every frame, which halved the frame rate while the
// balloons were rising.
export function pop(el: Element, delay: number, from: number, duration = 640, easing?: string, blur = true) {
  easing ??= bounceEasing ??= buildBounceEasing();
  blur &&= !PHONE; // too heavy for a phone to redraw every frame
  const filter = (amount: string) => (blur ? { filter: `blur(${amount})` } : {});
  const animation = el.animate(
    [
      { opacity: 0, scale: from, ...filter(FADE_BLUR) },
      { opacity: 1, scale: (from + 1) / 2, offset: 0.5, ...filter("0") },
      { opacity: 1, scale: 1, ...filter("0") },
    ],
    { delay, duration, easing, fill: "backwards" },
  );
  if (el instanceof HTMLElement) {
    el.style.willChange = blur ? "opacity, scale, filter" : "opacity, scale";
    const release = () => el.style.removeProperty("will-change");
    animation.finished.then(release, release);
  }
  return animation;
}

// The landing page's cards, `first` being the large one. On phones they rise and
// fade into place instead of bouncing: only what a phone can move without
// redrawing them.
function enterCard(el: Element, delay: number, first: boolean) {
  if (!PHONE) return pop(el, delay, first ? 0.94 : 0.88);
  return el.animate(
    { opacity: [0, 1], transform: ["translateY(2.8rem) scale(0.97)", "none"] },
    { delay, duration: 800, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
  );
}

// The pop the hero's social buttons come in with, for anything else that
// should match them (the directory's header pills).
export const popButton = (el: Element, delay: number) =>
  pop(el, delay, 0.6, INTRO.socialsDuration, (socialsEasing ??= buildBounceEasing(INTRO.socialsBounceSwings)));

// Coming to the home page from another one: its cards and social buttons pop in
// as they do in the intro, once the sky is on its way back down. Call before
// paint. Returns a cleanup function.
const RETURN = { content: 160, stagger: 80 };
export function popHero(hero: Element) {
  // Only on a page change (lib/route.ts), which reduced motion has none of.
  if (!root().dataset.route) return;
  const running: Animation[] = [];
  hero.querySelectorAll(".main-thumb, .side-thumb, .media-card").forEach((el, step) => {
    running.push(enterCard(el, RETURN.content + step * RETURN.stagger, step === 0));
  });
  [...hero.querySelectorAll(".social")]
    .filter((button) => button.getClientRects().length > 0)
    .forEach((button, i) => running.push(popButton(button, i * INTRO.socialsStagger)));
  return () => running.forEach((animation) => animation.cancel());
}

// Plays everything except the balloons, which BalloonField drives because their
// positions belong to the physics world. Returns a cleanup function.
export function playIntro() {
  let cancelled = false;
  let revealTimer = 0;
  let unlockTimer = 0;
  const running: Animation[] = [];

  introAssetsReady().then(() => {
    if (cancelled) return;
    const find = <T extends Element>(selector: string) => [...document.querySelectorAll<T>(selector)];

    const [frame] = find<HTMLElement>(".site-logo");
    const [logo] = find<HTMLElement>(".site-logo a");
    const [logoImage] = find<HTMLElement>(".site-logo img");
    const { top, height } = frame.getBoundingClientRect();
    const toCenter = window.innerHeight / 2 - (top + height / 2);
    const centerScale = matchMedia("(max-width: 899px)").matches
      ? INTRO.phoneLogoCenterScale
      : INTRO.logoCenterScale;
    const contentAt = (step: number) => INTRO.content + step * INTRO.contentStagger;
    running.push(
      // The pop is on the image so its scale multiplies with the link's center scale.
      pop(logoImage, INTRO.logoPop, 0.72, 860),
      logo.animate(
        { translate: [`0 ${toCenter}px`, "0 0"], scale: [centerScale, 1] },
        { delay: INTRO.lift, duration: INTRO.liftDuration, easing: LIFT_EASING, fill: "backwards" },
      ),
    );

    // The white rises from below the fold over the blue. The cloud bank along
    // the hero's bottom (.front-clouds) comes with it: on a short hero it would
    // otherwise sit in the opening blue.
    for (const white of find(".hero-white, .front-clouds")) {
      running.push(
        white.animate(
          { translate: [`0 ${window.innerHeight}px`, "0 0"] },
          { delay: INTRO.white, duration: INTRO.whiteDuration, easing: WHITE_EASING, fill: "backwards" },
        ),
      );
    }

    // The tagline under the cards (.tagline-below) has its own reveal on scroll.
    for (const tagline of find(".tagline:not(.tagline-below)")) {
      running.push(
        tagline.animate(
          { opacity: [0, 1], filter: [`blur(${FADE_BLUR})`, "blur(0)"] },
          { delay: INTRO.tagline, duration: 500, easing: "ease-out", fill: "backwards" },
        ),
      );
    }

    // The social buttons and sound toggle pop in, ahead of the tagline.
    // The scroll arrow pops in the same way, once the page can scroll.
    for (const arrow of find(".scroll-arrow")) running.push(popButton(arrow, SETTLED));

    // (Only those showing: phones and desktop each hide some.)
    const socials = find(".social").filter((button) => button.getClientRects().length > 0);
    socials.forEach((button, i) => {
      running.push(popButton(button, INTRO.socials + i * INTRO.socialsStagger));
    });

    running.push(...shineLogo(INTRO.shine));

    // Thumbnails and menu share the same steps, so they run down the page together.
    find(".main-thumb, .side-thumb, .media-card").forEach((el, step) =>
      running.push(enterCard(el, contentAt(step), step === 0)),
    );
    find(".nav-icons").forEach((el, step) => running.push(pop(el, contentAt(step), 0.6, 580)));
    for (const sidebar of find(".sidebar")) {
      running.push(
        sidebar.animate(
          { opacity: [0, 1] },
          { delay: contentAt(0), duration: 200, easing: "ease-out", fill: "backwards" },
        ),
      );
    }

    startedAt = performance.now();
    root().dataset.intro = "playing";
    revealTimer = window.setTimeout(() => {
      delete root().dataset.intro;
      reveal();
    }, INTRO.reveal);
    unlockTimer = window.setTimeout(unlockScroll, SETTLED);
  });

  return () => {
    cancelled = true;
    clearTimeout(revealTimer);
    clearTimeout(unlockTimer);
    // If it was cut short after starting, it won't run again to unlock the page.
    if (!isIntroPending()) unlockScroll();
    running.forEach((animation) => animation.cancel());
  };
}
