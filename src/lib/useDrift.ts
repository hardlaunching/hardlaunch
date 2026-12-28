import { useEffect, type RefObject } from "react";

// Parallax for the about page's pieces: as the page scrolls, each moves up
// faster than the text by its own share of the scroll (data-drift on the
// piece), so they read as lying above it. At the top of the page everything is
// where data/about.ts puts it. The piece's `translate` is moved, and what's
// dragged (useDrag.ts) is inside it, so the two add up.

// How quickly a piece catches up with where the scroll puts it (per second):
// close behind, but soft enough to smooth out a mouse wheel's steps.
const FOLLOW = 14;
const MAX_STEP = 1 / 30; // s

export function useDrift(stage: RefObject<HTMLElement | null>, edge: number) {
  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    // Not on phones, where the pieces sit right above and below the text and
    // would run into it.
    const off = matchMedia("(max-width: 899px), (prefers-reduced-motion: reduce)");
    const pieces = [...box.querySelectorAll<HTMLElement>("[data-drift]")].map((el) => ({
      el,
      seen: el.firstElementChild as HTMLElement, // turned and dragged
      share: Number(el.dataset.drift),
      y: 0,
    }));
    let frame = 0;
    let last = 0;

    const move = (follow: number) => {
      const { top, bottom } = box.getBoundingClientRect();
      const scrolled = off.matches ? 0 : Math.max(0, window.scrollY);
      // All measured first, then all moved, so the page is laid out only once.
      const targets = pieces.map(({ seen, share, y }) => {
        // One that's held stays in the hand.
        if ("dragging" in seen.dataset) return y;
        // Wherever it's been dragged to, it stays inside the stage.
        const rect = seen.getBoundingClientRect();
        const lowest = bottom - edge - (rect.bottom - y);
        const highest = top + edge - (rect.top - y);
        return off.matches ? 0 : Math.max(highest, Math.min(lowest, -scrolled * share));
      });
      let moving = false;
      pieces.forEach((piece, i) => {
        const left = targets[i] - piece.y;
        const there = Math.abs(left) < 0.1;
        piece.y = there ? targets[i] : piece.y + left * follow;
        if (!there) moving = true;
        piece.el.style.translate = piece.y ? `0 ${piece.y.toFixed(2)}px` : "";
      });
      return moving;
    };
    const step = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, MAX_STEP) : 1 / 60;
      last = now;
      frame = move(1 - Math.exp(-FOLLOW * dt)) ? requestAnimationFrame(step) : 0;
    };
    const wake = () => {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(step);
    };

    move(1);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      for (const { el } of pieces) el.style.translate = "";
    };
  }, [stage, edge]);
}
