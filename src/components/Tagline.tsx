"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { CoverFrame, type Cover } from "./CoverFrame";

// The line under the logo. The earlier version, with hover previews on
// "videos, design, sites, events, marketing", is in git history (main).
// `below`: the "media" layout's version, under the cards and above the
// directory: centred over a full-width framed image that changes as the words
// come in, pinned while they do, once a visit (TaglineBelow).
export function Tagline({ below = false }: { below?: boolean }) {
  if (below) return <TaglineBelow />;
  return (
    <p className="tagline">
      We get the world rooting for you
      <br />
      through whatever it takes.
    </p>
  );
}

// Its middle line, word by word: each comes in on its own as the tagline is
// scrolled through, and the image behind it turns to that word's.
// Placeholder images until each word has its own work picked out.
const WORDS: { word: string; cover: Cover }[] = [
  {
    word: "videos",
    cover: {
      src: "/assets/media/eigen.png",
      caption: "Eigen launch film, 2026",
    },
  },
  {
    word: "design",
    cover: { src: "/assets/media/zine.png", caption: "Ghost zine, 2026" },
  },
  {
    word: "sites",
    cover: { src: "/assets/media/tomo.png", caption: "Tomo launch site, 2026" },
  },
  {
    word: "events",
    cover: { src: "/assets/media/flora.png", caption: "Flora launch, 2026" },
  },
  {
    word: "marketing",
    cover: { src: "/assets/media/spur.png", caption: "Spur launch, 2026" },
  },
];
const COVERS = WORDS.map(({ cover }) => cover);

// How it plays, as `progress` runs 0 to 1 over the scroll:
// - 0 is when the image's top comes up past ENTER (a share of the screen's
//   height, from the top). On the way up to the middle of the screen, where
//   it pins (.tagline-below-pin is sticky), the image fades and rises in,
//   done just before it gets there.
// - Once it's pinned, the first line, each word and then the last line come
//   in one after another, each overlapping the next by most of its own
//   length, so they ripple in rather than tick. All in by TEXT_END, so there's
//   a moment to read it before it scrolls on.
// The scroll is eased (EASE per frame), so a flick of the wheel glides.
// It plays once a visit: when it reaches the end it stays as it is, and the
// stretch it was pinned for is taken out of the page (see finish), so
// scrolling back up past it is ordinary scrolling.
const ENTER = 0.85;
const TEXT_END = 0.88;
const PIECES = WORDS.length + 2; // the first line, the words, the last line
const PIECE = 0.3; // each piece's fade, as a share of the text's stretch
const EASE = 0.14;

const clamp = (n: number) => Math.min(1, Math.max(0, n));

function TaglineBelow() {
  const track = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const pieces = useRef<(HTMLSpanElement | null)[]>([]);
  const media = useRef<HTMLDivElement>(null);
  const [word, setWord] = useState(0);

  useEffect(() => {
    const el = track.current;
    const box = pin.current;
    if (!el || !box) return;
    let frame = 0;
    let shown = -1; // progress last drawn
    let lastWord = 0;
    let done = false;

    const measure = () => {
      const vh = window.innerHeight;
      const rect = el.getBoundingClientRect();
      const stuck = (vh - box.offsetHeight) / 2; // where the pin sits
      const approach = ENTER * vh - stuck; // from ENTER to pinned
      const pinned = el.offsetHeight - box.offsetHeight; // pinned, scrolling
      // Before it pins the track's top is the image's; after, the image
      // stays put while the track runs on under it.
      return {
        progress: clamp((ENTER * vh - rect.top) / (approach + pinned)),
        pinAt: clamp(approach / (approach + pinned)),
      };
    };

    const draw = (p: number, pinAt: number) => {
      media.current?.style.setProperty(
        "--r",
        String(clamp(p / (pinAt * 0.85))),
      );
      // The text's stretch: from when it pins to TEXT_END.
      const t = clamp((p - pinAt) / (TEXT_END - pinAt));
      const step = (1 - PIECE) / (PIECES - 1);
      let latest = 0;
      pieces.current.forEach((node, i) => {
        const r = clamp((t - i * step) / PIECE);
        node?.style.setProperty("--r", String(r));
        // Words are pieces 1 to WORDS.length; the image follows the last
        // one more than half in.
        if (i >= 1 && i <= WORDS.length && r > 0.5) latest = i - 1;
      });
      if (latest !== lastWord) {
        lastWord = latest;
        setWord(latest);
      }
    };

    // Played through: everything stays in, and the pinned stretch is taken
    // out of the hero (its height follows --tagline-scroll), with the page
    // scrolled up by as much, so nothing on screen moves.
    const finish = () => {
      done = true;
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      draw(1, 0);
      const hero = el.closest<HTMLElement>(".hero");
      if (!hero) return;
      const before = box.getBoundingClientRect().top;
      hero.style.setProperty("--tagline-scroll", "0px");
      const moved = box.getBoundingClientRect().top - before;
      window.scrollTo({ top: window.scrollY + moved, behavior: "instant" });
    };

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      frame = 0;
      if (done) return;
      const { progress, pinAt } = measure();
      const next =
        reduced || shown < 0 ? progress : shown + (progress - shown) * EASE;
      shown = Math.abs(progress - next) < 0.0005 ? progress : next;
      draw(shown, pinAt);
      if (shown >= 1) finish();
      else if (shown !== progress) frame = requestAnimationFrame(tick);
    };
    const request = () => {
      frame ||= requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, []);

  const piece = (i: number) => (node: HTMLSpanElement | null) => {
    pieces.current[i] = node;
  };

  // A tall track to scroll through, with the image and the text over it
  // pinned in the middle of the screen while it does.
  return (
    <div className="tagline-below" ref={track}>
      <div className="tagline-below-pin" ref={pin}>
        <div className="tagline-below-media" ref={media} aria-hidden="true">
          <CoverFrame covers={COVERS} active={COVERS[word]} />
        </div>
        <p className="tagline-below-text">
          <span className="tagline-line tagline-piece" ref={piece(0)}>
            We get the world rooting for you through
          </span>
          <span className="tagline-line">
            {WORDS.map(({ word }, i) => (
              <Fragment key={word}>
                {i > 0 ? " " : null}
                <span className="tagline-word tagline-piece" ref={piece(i + 1)}>
                  {word},
                </span>
              </Fragment>
            ))}
          </span>
          <span className="tagline-line tagline-piece" ref={piece(WORDS.length + 1)}>
            &amp; whatever else it takes.
          </span>
        </p>
      </div>
    </div>
  );
}
