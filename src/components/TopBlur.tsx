"use client";

import { useEffect, useRef } from "react";

// The blur builds up with scrolling instead of switching on: clear at the top of
// the page, full strength once the page has scrolled FULL_AT px.
const START_AT = 20;
const FULL_AT = 420;

// A fixed band across the top of the screen. As the page scrolls, what passes
// under it blurs, more toward the top edge. At the very top of the page it stays
// clear, so the sky and balloons aren't blurred. Styled in styles.css (.top-blur).
export function TopBlur() {
  const band = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = band.current;
    if (!el) return;
    let frame = 0;
    let drawn = -1;
    const apply = () => {
      frame = 0;
      const t = Math.min(1, Math.max(0, (window.scrollY - START_AT) / (FULL_AT - START_AT)));
      if (t === drawn) return; // the same as it is: nothing to redraw
      drawn = t;
      // Eased in and out, so it neither pops in at the start nor stops abruptly.
      // This scales the blur itself: fading the band's opacity instead would cut
      // its backdrop blur off from the page under it, blurring nothing.
      el.style.setProperty("--strength", (t * t * (3 - 2 * t)).toFixed(3));
      // A blur of nothing still costs four passes over the page every frame.
      el.style.visibility = t > 0 ? "" : "hidden";
    };
    const request = () => {
      frame ||= requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", request, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
    };
  }, []);

  return (
    <div className="top-blur" ref={band} aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}
