"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { tileWidths } from "../data/content";
import type { Launch, Media } from "../sanity/launches";
import { RowOutline, useRowOutline } from "../lib/rowOutline";
import { skipTagline } from "../lib/taglineSkip";
import { DotWave } from "./DotWave";

// Opens a company's row and scrolls the directory to it, from anywhere on the
// home page (the media cards' labels, MediaShowcase.tsx).
const SHOW_EVENT = "show-launch";
export function showLaunch(id: string) {
  window.dispatchEvent(new CustomEvent<string>(SHOW_EVENT, { detail: id }));
}

// How far below the top of the screen a row shown by `showLaunch` lands, in
// rem: clear of the logo and the top blur (.top-blur's --reach).
const SHOW_TOP = 16;

// true: any number of rows can be open at once. false: opening one closes the last.
const MULTIPLE_OPEN: boolean = false;

// On phones the top row, the latest launch, opens by itself, once. It waits until
// the list is this far (% of the screen's height) from coming into view: early
// enough to be open by the time it's seen, but not while the top of the page is
// still loading.
const AUTO_OPEN_AHEAD = 50;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "https://www.acme.com/en-US" -> "acme.com"
const siteLabel = (url: string) => new URL(url).hostname.replace(/^www\./, "");

// Where a launch was posted: "https://x.com/..." -> "View on X"
const postLabel = (url: string) => {
  const host = siteLabel(url);
  if (host === "x.com" || host === "twitter.com") return "View on X";
  if (host === "linkedin.com" || host === "lnkd.in") return "View on LinkedIn";
  return host;
};

// A pill, then a link out with an arrow, in the open row's side columns.
function LinkColumn({ label, href, children }: { label: string; href: string; children: string }) {
  return (
    <div className="launch-backers">
      <span className="launch-backers-label">{label}</span>
      <a className="launch-website" href={href} target="_blank" rel="noreferrer">
        {children}
        <svg className="launch-website-arrow" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2.5 7.5 7.5 2.5M3.5 2.5h4v4" />
        </svg>
      </a>
    </div>
  );
}

// "2026-11-01" -> "Nov 2026"
const monthLabel = (date: string) => {
  const [year, month] = date.split("-");
  return `${MONTHS[Number(month) - 1]} ${year}`;
};

// The directory's entrance. The stagger is in ms; how long each row's fade takes
// is --fade under .launch-row in styles.css.
const ROW_STAGGER = 80; // between rows that scroll into view at the same time
const REVEAL_INSET = 8; // % of the screen's height a row must clear before it shows

const EASE_RATE = 11; // how fast a row's image strip opens and closes; higher settles faster
const TILE_SCALE = 2.142; // tiles in content.ts (tileWidths) are drawn this much larger
// Images near either edge of the strip stretch outward and blur, as if pulled
// past it, on a side with more images to scroll to. The edge zone's full width is
// --edge in styles.css (.launch-tiles-wrap): none on phones, where the images run
// off the sides of the screen, sharp, over a small scroll bar (.launch-scroll).
const EDGE_PULL = {
  stretch: 0.45, // extra width of an image all the way into the edge, as a share
  blur: 10, // px of blur at the same point
};
// Scrolling up or down over an open row's images moves through them sideways.
const WHEEL = {
  rate: 18, // how fast the strip catches up with the wheel; higher is snappier
  gap: 200, // ms without a wheel event before the next one counts as a new scroll
};
const VIDEO_ASPECT = 16 / 9; // a video tile's shape until its own is known
const TILE_HEIGHT = 28; // rem; .launch-tile's height in styles.css, for a gray tile's shape

// Drags a strip of images sideways with the mouse. Touch and trackpads scroll it natively.
function dragToScroll(e: PointerEvent<HTMLDivElement>) {
  if (e.pointerType !== "mouse" || e.button !== 0) return;
  const el = e.currentTarget;
  const startX = e.clientX;
  const startScroll = el.scrollLeft;
  delete el.dataset.dragged;
  const move = (ev: globalThis.PointerEvent) => {
    el.scrollLeft = startScroll - (ev.clientX - startX);
    // Past a few px it's a drag, and the click it ends with doesn't open an image.
    if (Math.abs(ev.clientX - startX) > 4) el.dataset.dragged = "";
  };
  const up = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    delete el.dataset.dragging;
  };
  el.dataset.dragging = "";
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  e.preventDefault();
}

// The image strip: a plain row that starts where the row's name does and scrolls
// sideways to its last image. Images entering an edge stretch and blur
// (EDGE_PULL), but only where there's more to scroll to: each edge zone grows
// from nothing as the strip scrolls away from that end, so the first and last
// images sit sharp when the strip rests there.
function useStrip(open: boolean) {
  const tiles = useRef<HTMLDivElement>(null);

  const pull = () => {
    const el = tiles.current;
    const end = el?.lastElementChild as HTMLElement | null | undefined;
    if (!el || !end) return;
    const edge = parseFloat(getComputedStyle(el).scrollPaddingRight) || 0;
    const view = el.clientWidth;
    // The scroll bar: how much of the strip shows at once, and how far along it
    // is (Safari lets a strip be pulled past its ends).
    const wrap = el.parentElement;
    const past = el.scrollWidth - view;
    wrap?.style.setProperty("--shown", (view / el.scrollWidth).toFixed(4));
    wrap?.style.setProperty("--along", (past > 0 ? Math.min(1, Math.max(0, el.scrollLeft / past)) : 0).toFixed(4));
    wrap?.toggleAttribute("data-scrolls", past > 1);
    // Not scrollWidth, which grows while the last image is stretched.
    const rest = end.offsetLeft + end.offsetWidth - view - el.scrollLeft;
    const zoneLeft = Math.min(edge, Math.max(0, el.scrollLeft));
    const zoneRight = Math.min(edge, Math.max(0, rest));
    // The fades in styles.css (.launch-tiles, .launch-edge) keep to the same zones.
    el.parentElement?.style.setProperty("--edge-left", `${zoneLeft.toFixed(1)}px`);
    el.parentElement?.style.setProperty("--edge-right", `${zoneRight.toFixed(1)}px`);
    for (const node of el.children) {
      const tile = node as HTMLElement;
      const w = tile.offsetWidth;
      const left = tile.offsetLeft - el.scrollLeft;
      const right = left + w;
      // How far it reaches into each edge zone, in px.
      const inLeft = zoneLeft && Math.max(0, zoneLeft - left);
      const inRight = zoneRight && Math.max(0, right - (view - zoneRight));
      // 0 while it's clear of the edge zones, or fills all the space between them
      // (one wider than that, as on phones, never fits clear of both); 1 once
      // it's wholly past an inner line.
      const clear = view - zoneLeft - zoneRight;
      const shown = Math.max(0, w - inLeft - inRight);
      const t = inLeft || inRight ? 1 - Math.min(1, shown / Math.max(1, Math.min(w, clear))) : 0;
      const eased = t * t * (3 - 2 * t);
      if (eased < 0.001) {
        if (tile.style.transform) {
          tile.style.transform = "";
          tile.style.filter = "";
        }
        continue;
      }
      // Stretches out toward the edge it's going into.
      tile.style.transformOrigin = inLeft > inRight ? "right center" : "left center";
      tile.style.transform = `scaleX(${(1 + EDGE_PULL.stretch * eased).toFixed(4)})`;
      tile.style.filter = `blur(${(EDGE_PULL.blur * eased).toFixed(2)}px)`;
    }
  };

  // Each opening starts back at the first image.
  useLayoutEffect(() => {
    if (open && tiles.current) tiles.current.scrollLeft = 0;
    pull();
    window.addEventListener("resize", pull);
    return () => window.removeEventListener("resize", pull);
  }, [open]);

  // Vertical scrolling over the strip moves it sideways; once it's at that end,
  // the page scrolls on as usual. A scroll that started elsewhere on the page
  // stays the page's, so the strip doesn't catch it while passing under the pointer.
  useEffect(() => {
    const el = tiles.current;
    if (!open || !el) return;
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let mine = false; // whether the scroll under way belongs to the strip
    let lastWheel = -Infinity;
    let pos = 0;
    let target = 0;
    let frame = 0;
    let last = 0;

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const tick = (now: number) => {
      if ("dragging" in el.dataset) return stop();
      pos += (target - pos) * (1 - Math.exp((-Math.max(0, now - last) / 1000) * WHEEL.rate));
      last = now;
      const done = Math.abs(target - pos) < 0.5;
      el.scrollLeft = done ? target : pos;
      frame = done ? 0 : requestAnimationFrame(tick);
    };

    // Runs before onWheel, for every scroll on the page.
    const track = (e: WheelEvent) => {
      if (e.timeStamp - lastWheel > WHEEL.gap) mine = el.contains(e.target as Node);
      lastWheel = e.timeStamp;
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // pinch zoom
      // Sideways already: the browser scrolls it.
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return stop();
      if (!mine || !e.cancelable) return;
      const end = el.lastElementChild as HTMLElement;
      const max = Math.max(0, end.offsetLeft + end.offsetWidth - el.clientWidth);
      const from = frame ? target : el.scrollLeft;
      if (e.deltaY > 0 ? from >= max - 1 : from <= 1) {
        mine = false;
        return;
      }
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1; // lines, pages, px
      target = Math.min(max, Math.max(0, from + e.deltaY * unit));
      if (instant) {
        el.scrollLeft = target;
      } else if (!frame) {
        pos = el.scrollLeft;
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    window.addEventListener("wheel", track, { capture: true, passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      stop();
      window.removeEventListener("wheel", track, { capture: true });
      el.removeEventListener("wheel", onWheel);
    };
  }, [open]);

  return { tiles, onScroll: pull };
}

// A clicked image, opened in the strip's place. On desktop a column to its right
// holds a back button with the caption under it; on phones they sit under the
// image. The back button, any other click, or Escape closes it again.
// A gray tile (a company with no files yet) opens too, as a gray panel of the
// tile's shape, so the layout reads the same before the media arrives.
type Zoomed = Media | { kind: "placeholder"; key: string; aspect: number; caption: string };
const zoomKey = (item: Zoomed) => (item.kind === "placeholder" ? item.key : item.src);

// Shown over an image or video until it's there: a wave of halftone
// dots in its shape. One that's ready at once (cached) never shows it.
const LOADING = {
  instant: 60, // ms within which a file counts as ready at once
  fade: 300, // ms it takes to clear; .launch-loading's transition in styles.css
};

function Loading({ done }: { done: boolean }) {
  const [gone, setGone] = useState(false);
  const since = useRef(0);
  useLayoutEffect(() => {
    since.current ||= performance.now();
    if (!done) return;
    if (performance.now() - since.current < LOADING.instant) return setGone(true);
    const timer = window.setTimeout(() => setGone(true), LOADING.fade);
    return () => window.clearTimeout(timer);
  }, [done]);
  if (gone) return null;
  return (
    <div className="launch-loading" data-done={done ? "" : undefined}>
      <DotWave className="launch-loading-dots" />
    </div>
  );
}

// Whether an image or video has something to show, and the props that tell. A
// video does once its still is in, or its first frame. One that fails counts too,
// so the dots don't run forever.
function useLoaded(still?: string) {
  const [loaded, setLoaded] = useState(false);
  const done = () => setLoaded(true);
  useEffect(() => {
    if (!still) return;
    const image = new Image();
    image.onload = () => setLoaded(true);
    image.src = still;
    return () => {
      image.onload = null;
    };
  }, [still]);
  const image = {
    ref: (el: HTMLImageElement | null) => {
      if (el?.complete && el.naturalWidth) done(); // already there
    },
    onLoad: done,
    onError: done,
  };
  return { loaded, image, video: { onLoadedData: done, onError: done } };
}

// Opened at its final size from the start (.launch-zoom-media works it out from
// the shape and width), so nothing beside or under it moves when it loads.
function ZoomMedia({ item }: { item: Media }) {
  const { loaded, image, video } = useLoaded(item.still);
  // Only needed for a video opened before its tile had read its size.
  const [size, setSize] = useState({ aspect: item.aspect, width: item.width });
  const style = {
    "--aspect": size.aspect ?? VIDEO_ASPECT,
    "--natural": size.width ? `${size.width}px` : undefined,
  } as CSSProperties;
  return (
    <div className="launch-zoom-media" style={style}>
      {item.kind === "image" ? (
        <img {...image} src={item.src} alt={item.alt} decoding="sync" draggable={false} />
      ) : (
        <video
          {...video}
          src={item.src}
          poster={item.still}
          muted
          loop
          playsInline
          autoPlay
          aria-label={item.alt}
          onLoadedMetadata={(e) => {
            const { videoWidth, videoHeight } = e.currentTarget;
            if (videoWidth && videoHeight) setSize({ aspect: videoWidth / videoHeight, width: videoWidth });
          }}
        />
      )}
      <Loading done={loaded} />
    </div>
  );
}

function Zoom({ item, onClose }: { item: Zoomed; onClose: () => void }) {
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    const onClick = () => close.current();
    // Listens from the next task on, so the click that opened it doesn't close it.
    const timer = window.setTimeout(() => document.addEventListener("click", onClick), 0);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <figure className="launch-zoom">
      {item.kind === "placeholder" ? (
        <div
          className="launch-zoom-media launch-zoom-placeholder"
          style={{ "--aspect": item.aspect } as CSSProperties}
        />
      ) : (
        <ZoomMedia item={item} />
      )}
      <div className="launch-zoom-side">
        <button type="button" className="launch-zoom-back launch-backers-label" onClick={() => close.current()}>
          <svg className="launch-zoom-back-arrow" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M8 5H2M4.5 2.5 2 5l2.5 2.5" />
          </svg>
          Back
        </button>
        {item.caption && (
          <figcaption className="launch-zoom-caption">
            <span key={zoomKey(item)} className="caption-text">{item.caption}</span>
          </figcaption>
        )}
      </div>
    </figure>
  );
}

// An image or video in the strip, as tall as the rest and as wide as its own
// shape makes it, so none of it is cut off. A video's shape is only known once
// the browser has read the start of it, unless Sanity has it. Empty until `load`:
// see Row. Plays a video's short clip where there is one; clicked open, it's the
// whole thing.
function MediaTile({
  item,
  load,
  onClick,
  onShape,
}: {
  item: Media;
  load: boolean;
  onClick: (item: Media) => void;
  onShape: () => void;
}) {
  const [aspect, setAspect] = useState(item.aspect);
  const loaded = useLoaded(load ? item.still : undefined);
  const video = useRef<HTMLVideoElement>(null);
  const shaped = useRef(onShape);
  shaped.current = onShape;

  // It may have loaded before React got to it.
  const measure = () => {
    const { videoWidth = 0, videoHeight = 0 } = video.current ?? {};
    if (!item.aspect && videoWidth && videoHeight) setAspect(videoWidth / videoHeight);
  };
  useEffect(measure, []);
  // The strip's edges depend on how wide it is.
  useLayoutEffect(() => shaped.current(), [aspect]);

  return (
    <div
      className="launch-tile"
      data-media=""
      data-zoomable="true"
      style={{ aspectRatio: aspect ?? VIDEO_ASPECT }}
      onClick={() => {
        // Opens with the size a video turned out to have.
        const { videoWidth = 0, videoHeight = 0 } = video.current ?? {};
        onClick(!item.width && videoWidth && videoHeight ? { ...item, aspect: videoWidth / videoHeight, width: videoWidth } : item);
      }}
    >
      {!load ? null : item.kind === "image" ? (
        <img {...loaded.image} src={item.src} alt={item.alt} loading="lazy" draggable={false} />
      ) : (
        <video
          {...loaded.video}
          ref={video}
          src={item.clip ?? item.src}
          poster={item.still}
          muted
          loop
          playsInline
          preload="metadata"
          draggable={false}
          onLoadedMetadata={measure}
        />
      )}
      {load && <Loading done={loaded.loaded} />}
    </div>
  );
}

// Each row opens to a strip of images from the launch, with a short write-up under it.
function Row({
  launch,
  open,
  onToggle,
  onEnter,
}: {
  launch: Launch;
  open: boolean;
  onToggle: (id: string) => void;
  onEnter: (e: PointerEvent<HTMLLIElement>) => void;
}) {
  // The image clicked open, if any; closing the row closes it too.
  const [zoomed, setZoomed] = useState<Zoomed | null>(null);
  const strip = useStrip(open);
  // A row's images and videos wait until it's pointed at or opened, so the ones
  // in closed rows don't hold up the top of the page. Then they stay.
  const [wanted, setWanted] = useState(false);
  const load = wanted || open;
  useEffect(() => {
    if (open) setWanted(true);
    else setZoomed(null);
  }, [open]);

  const zoomInto = (item: Zoomed) => {
    if (strip.tiles.current?.dataset.dragged === undefined) setZoomed(item);
  };

  // Videos only play while their row is open and they're on screen themselves, so
  // several open rows cost no more than what shows of them.
  useEffect(() => {
    if (!open) return;
    const videos = [...(strip.tiles.current?.querySelectorAll("video") ?? [])];
    const onScreen = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const video = target as HTMLVideoElement;
        if (isIntersecting) video.play().catch(() => {});
        else video.pause();
      }
    });
    videos.forEach((video) => onScreen.observe(video));
    return () => {
      onScreen.disconnect();
      videos.forEach((video) => video.pause());
    };
  }, [open, strip.tiles]);

  return (
    <li className="launch-row" data-id={launch.id} data-open={open}
      onPointerEnter={(e) => {
        setWanted(true);
        onEnter(e);
      }}
    >
      <button
        type="button"
        className="launch-head"
        style={{ minHeight: `calc(${launch.h / 10}rem + 3.5248rem)` }}
        aria-expanded={open}
        onClick={() => onToggle(launch.id)}
      >
        <span className="launch-logo" style={{ width: `${launch.w / 10}rem`, height: `${launch.h / 10}rem` }}>
          <img src={launch.logo} alt="" loading="lazy" draggable={false} />
        </span>
        <span className="launch-name" style={{ color: open ? undefined : launch.color }}>{launch.name}</span>
        <span className="launch-type">{launch.type}</span>
        <span className="launch-founder">{launch.founder}</span>
        {/* Only the first; the open row lists them all. */}
        <span className="launch-backer">{launch.backers[0]}</span>
        <span className="launch-date">{monthLabel(launch.date)}</span>
      </button>
      <div className="launch-strip">
        <div className="launch-strip-clip">
          <div className="launch-tiles-wrap" data-zoomed={zoomed ? "true" : undefined}>
            <div className="launch-tiles" ref={strip.tiles} onPointerDown={dragToScroll} onScroll={strip.onScroll}>
              {launch.media.map((item) => (
                <MediaTile key={item.src} item={item} load={load} onClick={zoomInto} onShape={strip.onScroll} />
              ))}
              {/* A company with no files yet shows gray tiles instead. */}
              {launch.media.length === 0 &&
                tileWidths.map((width, i) => (
                  <div
                    key={i}
                    className="launch-tile"
                    data-zoomable="true"
                    style={{ width: `${(width * TILE_SCALE) / 10}rem` }}
                    onClick={() =>
                      zoomInto({
                        kind: "placeholder",
                        key: `placeholder-${i}`,
                        aspect: (width * TILE_SCALE) / 10 / TILE_HEIGHT,
                        caption: `Image ${i + 1} coming soon`,
                      })
                    }
                  />
                ))}
            </div>
            <span className="launch-edge" data-side="left" aria-hidden="true" />
            <span className="launch-edge" data-side="right" aria-hidden="true" />
            <span className="launch-scroll" aria-hidden="true">
              <span />
            </span>
            {zoomed && <Zoom key={zoomKey(zoomed)} item={zoomed} onClose={() => setZoomed(null)} />}
          </div>
          <div className="launch-about">
            <p className="launch-blurb">{launch.blurb}</p>
            {launch.backers.length > 0 && (
              <div className="launch-backers">
                <span className="launch-backers-label">Backed by</span>
                <ul className="launch-backers-list">
                  {launch.backers.map((backer) => (
                    <li key={backer}>{backer}</li>
                  ))}
                </ul>
              </div>
            )}
            {(launch.link || launch.website) && (
              <div className="launch-links">
                {launch.link && (
                  <LinkColumn label="Launch" href={launch.link}>
                    {postLabel(launch.link)}
                  </LinkColumn>
                )}
                {launch.website && (
                  <LinkColumn label="Website" href={launch.website}>
                    {siteLabel(launch.website)}
                  </LinkColumn>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

export function Launches({ launches }: { launches: Launch[] }) {
  const section = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [openIds, setOpenIds] = useState<string[]>([]);
  const heights = useRef<number[]>(launches.map(() => 0)); // 0 closed, 1 open
  const held = useRef<string | null>(null); // the row last clicked, which stays put on screen
  const { outline, trackPointer, enterRow, leaveList, followHovered } = useRowOutline();

  const show = (id: string) =>
    setOpenIds((current) => (MULTIPLE_OPEN ? [...current.filter((other) => other !== id), id] : [id]));
  const toggle = (id: string) => {
    held.current = id;
    if (openIds.includes(id)) setOpenIds((current) => current.filter((other) => other !== id));
    else show(id);
  };

  // Eases each row's image strip toward open or closed.
  useEffect(() => {
    const strips = [...(list.current?.querySelectorAll<HTMLElement>(".launch-strip") ?? [])];
    const targets = launches.map((launch) => (openIds.includes(launch.id) ? 1 : 0));
    const current = heights.current;
    // The clicked row stays where it is on screen: as a row above it closes, the
    // page scrolls along by as much. Only by what `change` moved it, so it can still
    // be scrolled meanwhile. `drift` is what a browser that scrolls in whole px left over.
    const holdRow = strips.find((_, i) => launches[i].id === held.current)?.parentElement;
    let drift = 0;
    const holding = (change: () => void) => {
      if (!holdRow) return change();
      const top = () => holdRow.getBoundingClientRect().top;
      const target = top() - drift;
      change();
      const moved = top() - target;
      if (Math.abs(moved) < 0.01) return;
      window.scrollBy({ top: moved, behavior: "instant" });
      drift = top() - target;
      if (Math.abs(drift) > 1) drift = 0; // the end of the page
    };
    const resizeStrips = () => {
      strips.forEach((strip, i) => {
        const full = strip.firstElementChild instanceof HTMLElement ? strip.firstElementChild.offsetHeight : 0;
        strip.style.height = `${(current[i] * full).toFixed(2)}px`;
        // Fully open: CSS eases any later change in height, like an image
        // clicked open or closed (see the ResizeObserver below).
        strip.toggleAttribute("data-settled", current[i] === 1);
      });
    };
    const write = () => {
      holding(resizeStrips);
      followHovered();
    };
    // An open row's content changes height when an image is clicked open or closed.
    const resize = new ResizeObserver(() => {
      if (current.every((height, i) => height === targets[i])) write();
    });
    strips.forEach((strip) => strip.firstElementChild && resize.observe(strip.firstElementChild));
    // The hover outline follows along while CSS eases that height.
    let following = 0;
    const follow = () => {
      followHovered();
      following = requestAnimationFrame(follow);
    };
    const onRun = (e: TransitionEvent) => {
      if (e.target !== e.currentTarget || e.propertyName !== "height") return;
      cancelAnimationFrame(following);
      following = requestAnimationFrame(follow);
    };
    const onEnd = (e: TransitionEvent) => {
      if (e.target !== e.currentTarget || e.propertyName !== "height") return;
      cancelAnimationFrame(following);
      followHovered();
    };
    strips.forEach((strip) => {
      strip.addEventListener("transitionrun", onRun);
      strip.addEventListener("transitionend", onEnd);
      strip.addEventListener("transitioncancel", onEnd);
    });
    const stopFollowing = () => {
      cancelAnimationFrame(following);
      strips.forEach((strip) => {
        strip.removeEventListener("transitionrun", onRun);
        strip.removeEventListener("transitionend", onEnd);
        strip.removeEventListener("transitioncancel", onEnd);
      });
    };

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      targets.forEach((target, i) => (current[i] = target));
      write();
      return () => {
        resize.disconnect();
        stopFollowing();
      };
    }

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const blend = 1 - Math.exp(((now - last) / 1000) * -EASE_RATE);
      last = now;
      let settled = true;
      current.forEach((height, i) => {
        current[i] = height + (targets[i] - height) * blend;
        if (Math.abs(targets[i] - current[i]) > 0.0005) settled = false;
      });
      if (settled) targets.forEach((target, i) => (current[i] = target));
      write();
      if (!settled) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      stopFollowing();
    };
  }, [openIds]);

  // showLaunch: opens the row and scrolls it near the top of the screen. Without
  // MULTIPLE_OPEN a row open above it closes as the page scrolls, so the target
  // allows for the height it's about to lose.
  useEffect(() => {
    const onShow = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const rows = [...(list.current?.querySelectorAll<HTMLElement>(".launch-row") ?? [])];
      const index = rows.findIndex((row) => row.dataset.id === id);
      if (index < 0) return;
      // Before measuring: it takes the tagline's pinned scroll out of the page.
      skipTagline();
      const lost = rows
        .slice(0, index)
        .filter((row) => !MULTIPLE_OPEN && row.dataset.open === "true")
        .reduce((sum, row) => sum + (row.querySelector<HTMLElement>(".launch-strip")?.offsetHeight ?? 0), 0);
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const top = rows[index].getBoundingClientRect().top + window.scrollY - lost - SHOW_TOP * rem;
      held.current = null; // it scrolls there itself
      show(id);
      window.scrollTo({
        top: Math.max(0, top),
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    };
    window.addEventListener(SHOW_EVENT, onShow);
    return () => window.removeEventListener(SHOW_EVENT, onShow);
  }, []);

  // Opens the top row on phones, unless another is already open (a card's
  // label, which gets here by showLaunch).
  useEffect(() => {
    const el = list.current;
    const top = launches[0]?.id;
    if (!el || !top) return;
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near.disconnect();
        if (matchMedia("(max-width: 899px)").matches) setOpenIds((current) => (current.length ? current : [top]));
      },
      { rootMargin: `0px 0px ${AUTO_OPEN_AHEAD}% 0px` },
    );
    near.observe(el);
    return () => near.disconnect();
  }, []);

  // The entrance. Each row fades in as it scrolls into view (that part is in
  // styles.css). Rows that come into view together are staggered from the top down.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const root = document.documentElement;
    // A row shows once it's a little way up from the bottom of the screen.
    const rows: IntersectionObserver = new IntersectionObserver(
      (entries) => {
        let arrived = 0;
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting || !(target instanceof HTMLElement)) continue;
          rows.unobserve(target);
          target.style.setProperty("--delay", `${arrived++ * ROW_STAGGER}ms`);
          target.dataset.shown = "";
        }
      },
      { rootMargin: `0px 0px -${REVEAL_INSET}% 0px` },
    );
    const watch = () => el.querySelectorAll(".launch-row").forEach((item) => rows.observe(item));
    // Nothing comes in while the intro is still playing over it.
    const unlocked = new MutationObserver(() => {
      if (root.classList.contains("intro-lock")) return;
      unlocked.disconnect();
      watch();
    });
    if (root.classList.contains("intro-lock")) unlocked.observe(root, { attributes: true, attributeFilter: ["class"] });
    else watch();
    return () => {
      unlocked.disconnect();
      rows.disconnect();
    };
  }, []);

  return (
    <section id="launches" className="launches" ref={section}>
      <div className="launches-table">
        <ul className="launch-list" ref={list} onPointerMove={trackPointer} onPointerLeave={leaveList}>
          {launches.map((launch) => (
            <Row key={launch.id} launch={launch} open={openIds.includes(launch.id)} onToggle={toggle} onEnter={enterRow} />
          ))}
          <RowOutline outline={outline} />
        </ul>
      </div>
    </section>
  );
}
