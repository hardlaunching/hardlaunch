"use client";

import { useEffect, useRef } from "react";

// The blur fades out as the end of the page comes up: full strength while at
// least FADE_OVER px of the page is still below the screen, clear at the very
// bottom, where there's nothing left to scroll to.
const FADE_OVER = 320;

// With `waits` (the blog's list, whose filters start out at the bottom of the
// screen), it's clear at the top of the page too, and builds up between these
// scroll distances, in px, once the filters have moved up out of its way.
const WAIT = { from: 140, to: 420 };

// A fixed band across the bottom of the screen, the top blur (TopBlur.tsx)
// turned upside down: what's still to come blurs under it, more toward the
// bottom edge. Styled in styles.css (.bottom-blur).
export function BottomBlur({ waits = false }: { waits?: boolean }) {
  const band = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = band.current;
    if (!el) return;
    let frame = 0;
    let drawn = -1;
    const apply = () => {
      frame = 0;
      const below = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
      const built = waits ? (window.scrollY - WAIT.from) / (WAIT.to - WAIT.from) : 1;
      const t = Math.min(1, Math.max(0, Math.min(built, below / FADE_OVER)));
      if (t === drawn) return; // the same as it is: nothing to redraw
      drawn = t;
      // Eased, and scaling the blur rather than the band's opacity, as at the top.
      el.style.setProperty("--strength", (t * t * (3 - 2 * t)).toFixed(3));
      // A blur of nothing still costs four passes over the page every frame.
      el.style.visibility = t > 0 ? "" : "hidden";
    };
    const request = () => {
      frame ||= requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    // The page grows and shrinks too (directory rows opening, media loading).
    const resize = new ResizeObserver(request);
    resize.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      resize.disconnect();
    };
  }, [waits]);

  return (
    <div className="bottom-blur" ref={band} aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}
