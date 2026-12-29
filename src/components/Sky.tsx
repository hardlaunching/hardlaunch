"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { BalloonField } from "./BalloonField";
import { Clouds } from "./Clouds";
import { Waves } from "./Waves";
import { moveSky, onSkyMotion, placeSky, skyLift, skyMoving, wavesUp } from "../lib/skyMotion";

// The sky at the top of every page: the blue, the blog's and about page's color waves, the logo balloons, the cloud
// shader and the riso grain. It's rendered once (<Sky /> in App.tsx) and stays alive across page
// changes, so the clouds never restart or jump; each page only says where it
// goes, with a <SkySlot /> (the home page's hero, the blog and about headers).
// The slot and this layer are `display: contents`, so the layers stack inside
// the page's own section exactly as if they'd been written there: on the home
// page the balloons still float between the blue and the clouds.

// Whether the sky's layers are in the host yet; slots keep their stand-in until
// they are, or the page would show bare blue in between.
let filled = false;
const onFilled = new Set<() => void>();

// Made on first use, in the browser: this module also loads on the server.
let skyHost: HTMLDivElement | undefined;
function getHost() {
  if (!skyHost) {
    skyHost = document.createElement("div");
    skyHost.className = "sky";
  }
  return skyHost;
}

// The clouds cover this fraction of the scroll distance less than the content
// does, so the blue lingers while the content moves past it.
const BACKGROUND_LAG = 0.4;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// How far down the page it stops drifting: the same depth on every page, the
// balloons' field (twice the clouds' depth), so the clouds and balloons keep
// together everywhere. Kept until a resize: reading styles on every scroll makes
// the browser work them all out again.
let depth: number | undefined;
function driftDepth() {
  if (depth === undefined) {
    const style = getComputedStyle(document.documentElement);
    const solid = parseFloat(style.getPropertyValue("--clouds-solid")) || 58.9;
    depth = solid * 2 * parseFloat(style.fontSize);
  }
  return depth;
}

function applyParallax() {
  const host = getHost();
  const layer = host.querySelector<HTMLElement>(":scope > .hero-white");
  // The section the slot sits in.
  const section = host.parentElement?.parentElement;
  const waves = host.querySelector<HTMLElement>(":scope > .sky-waves");
  if (!layer || !waves || !section) return;
  if (reduced()) {
    layer.style.transform = waves.style.transform = "";
    return;
  }
  const scrolled = Math.min(Math.max(window.scrollY, 0), driftDepth());
  layer.style.transform = waves.style.transform = `translate3d(0, ${(scrolled * BACKGROUND_LAG).toFixed(1)}px, 0)`;
}

function drawSky() {
  const lift = skyLift();
  // The blue's gradient (.hero-bg) moves with the clouds.
  getHost().style.setProperty("--sky-drawn", `${lift.toFixed(3)}rem`);
  const layer = getHost().querySelector<HTMLElement>(":scope > .hero-white");
  if (layer) layer.style.translate = lift ? `0 ${(-lift).toFixed(3)}rem` : "";
  // The color waves run down to where the clouds are solid white and stop there,
  // so when the clouds are down below the 404 page they go down with them:
  // otherwise their end would show, as a band across the blue.
  const waves = getHost().querySelector<HTMLElement>(":scope > .sky-waves");
  if (waves) waves.style.translate = lift < 0 ? `0 ${(-lift).toFixed(3)}rem` : "";
}

// Brings the sky to what the page now asks for: the clouds to its height
// (--sky-lift, read from the page's CSS), and the blog's and about page's color waves up or
// away. "move" goes there from wherever things are (lib/skyMotion.ts),
// and "place" is there at once.
// To and from those pages it sets off with the click, together with the
// logo, unless the page is scrolled down: then it waits until the page has
// glided back up near the top (or the new page is up, `landed`), so it isn't
// over before it's in view.
let waiting = false;
const inView = () => window.scrollY <= window.innerHeight * 0.25;
export function syncSky(how: "place" | "move", landed = true) {
  waiting = false;
  const style = getComputedStyle(document.documentElement);
  const rem = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
  const colors = document.documentElement.dataset.sky === "waves";
  const lift = rem("--sky-lift");
  if (how === "place" || reduced()) {
    placeSky(lift, colors);
    return;
  }
  if (!landed && (colors || wavesUp()) && !inView()) {
    waiting = true;
    return;
  }
  moveSky(lift, colors, !landed);
}

export function Sky({ logoRef }: { logoRef: RefObject<HTMLElement | null> }) {
  // Only in the browser: the sky is drawn with WebGL and physics, so the
  // server's page has just the blue (SkySlot's stand-in) until it's running.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // The clouds' layer is only there from now on, so on a fresh load of a page
  // that moves them, this is when they can be put in their place, just
  // as the stand-in shows them.
  useLayoutEffect(() => {
    if (!mounted) return;
    filled = true;
    onFilled.forEach((run) => run());
    const stop = onSkyMotion(drawSky);
    // The 404 page climbs out of the clouds as it opens.
    if (document.documentElement.dataset.sky === "above" && !reduced()) {
      placeSky(0, false);
      syncSky("move");
    } else syncSky("place");
    return () => {
      filled = false;
      stop();
    };
  }, [mounted]);

  useEffect(() => {
    let frame = 0;
    const request = () => {
      depth = undefined;
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        applyParallax();
        // Phones lift the clouds less; a resize across that line moves them
        // straight to the new height (unless a glide is under way).
        if (!skyMoving()) syncSky("place");
      });
    };
    applyParallax();
    // Straight away on scroll, not a frame later, so a page change's scripted
    // glide (lib/route.ts) moves the clouds in step with everything else.
    const onScroll = () => {
      applyParallax();
      if (waiting && inView()) syncSky("move", false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", request);
    };
  }, []);

  if (!mounted) return null;
  return createPortal(
    <>
      <div className="hero-bg" aria-hidden="true" />
      <Waves />
      <BalloonField logoRef={logoRef} />
      <Clouds />
      <div className="riso-grain" aria-hidden="true" />
    </>,
    getHost(),
  );
}

// Where the sky goes on this page. Moving the layer here (rather than
// rendering a new one) keeps the cloud canvas and its WebGL context alive.
// Until the sky arrives (on the server, and the moment before the browser
// fills it), the slot holds the blue and, except on the home page, whose intro
// brings it in, a still picture of it (.sky-stand-in) that then fades out.
export function SkySlot() {
  const ref = useRef<HTMLDivElement>(null);
  // "fading" only on a fresh load; later pages find the sky already there.
  const [standIn, setStandIn] = useState<"on" | "fading" | "off">("on");
  useLayoutEffect(() => {
    const slot = ref.current;
    if (!slot) return;
    const host = getHost();
    slot.prepend(host); // under the stand-in
    let frame = 0;
    // Once the sky has had a couple of frames to draw.
    const arrive = () => {
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => setStandIn("fading"));
      });
    };
    if (filled) setStandIn("off");
    else onFilled.add(arrive);
    applyParallax();
    drawSky();
    return () => {
      onFilled.delete(arrive);
      cancelAnimationFrame(frame);
      if (host.parentNode === slot) slot.removeChild(host);
    };
  }, []);
  return (
    <div className="sky-slot" ref={ref}>
      {standIn !== "off" && (
        <div className="sky" aria-hidden="true">
          {standIn === "on" && <div className="hero-bg" />}
          <div
            className="sky-stand-in"
            data-done={standIn === "fading" || undefined}
            onTransitionEnd={() => setStandIn("off")}
          />
        </div>
      )}
    </div>
  );
}
