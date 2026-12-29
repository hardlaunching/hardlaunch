"use client";

import { useLayoutEffect, useRef, type MouseEvent, type RefObject } from "react";
import { useFollow } from "../lib/useFollow";
import { onHoverOffSfx, onHoverSfx } from "../lib/sfx";
import { shineLogo } from "../lib/shine";
import { navigate } from "../lib/route";
import { TOUCH } from "../lib/touch";

// What the balloons do once the intro lets them go:
//   "orbit": they circle the logo and text at the top of the page, float up
//            when it scrolls, and circle again when it scrolls back.
//   "float": they rise to the top and float there, whatever the scroll.
export const BALLOON_DEFAULT: "orbit" | "float" = "float";

// Scrolling shrinks the logo from above the tagline into the top of the screen,
// beside the side menu. All lengths are in rem (1rem = 10 design px). `end`
// matches the side menu's margin. `scale` is relative to the logo's full size
// (.site-logo in styles.css): resizing that means changing this to match. That
// rule also has these numbers, to place the logo before this runs.
const DESKTOP = { start: 5.2, end: 2.4, scale: 0.3795, distance: 30 };
const PHONE = { start: 6.7, end: 1.2, scale: 0.4667, distance: 16 };

// On phones and touch screens it doesn't follow the scroll, which a script can only
// do in steps there. It goes between the two in one go (.site-logo's transition in
// styles.css), as the page passes these, in px: back a little later than away, so
// it never flips back and forth.
const TUCK_AT = 20;
const UNTUCK_AT = 6;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// `compact`: posts, the about page and the 404 page, where the logo stays tucked into the top.
// `home`: the home page, where a click goes back to the top; elsewhere it goes
// home.
export function Logo({
  logoRef: givenRef,
  compact = false,
  home = !compact,
}: {
  logoRef?: RefObject<HTMLHeadingElement | null>;
  compact?: boolean;
  home?: boolean;
}) {
  const ownRef = useRef<HTMLHeadingElement>(null);
  const logoRef = givenRef ?? ownRef;
  const { hitRef, targetRef } = useFollow<HTMLAnchorElement, HTMLSpanElement>(0.5);

  useLayoutEffect(() => {
    const el = logoRef.current;
    if (!el) return;
    const phone = matchMedia("(max-width: 899px)");
    const touch = matchMedia(TOUCH);
    let frame = 0;
    let tucked = false;
    let drawn = "";

    const apply = () => {
      frame = 0;
      const config = phone.matches ? PHONE : DESKTOP;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      tucked = window.scrollY > (tucked ? UNTUCK_AT : TUCK_AT);
      const scrolled = touch.matches ? Number(tucked) : window.scrollY / (config.distance * rem);
      const linear = compact ? 1 : Math.min(1, Math.max(0, scrolled));
      const eased = linear * linear * (3 - 2 * linear);
      const y = lerp(config.start, config.end, eased) * rem;
      const scale = lerp(1, config.scale, eased);
      const transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      if (transform === drawn) return;
      el.style.transform = drawn = transform;
    };
    const request = () => {
      frame ||= requestAnimationFrame(apply);
    };

    apply();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, [logoRef, compact]);

  // A click goes back to the top of the page, and light crosses the logo
  // (see lib/shine.ts).
  const onClick = (e: MouseEvent) => {
    e.preventDefault();
    if (!home) return navigate("/");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    shineLogo();
  };

  return (
    <h1 className="site-logo" data-compact={compact || undefined} ref={logoRef}>
      <a
        href={home ? "#top" : "/"}
        aria-label={home ? "Hard Launch, back to top" : "Hard Launch, home"}
        ref={hitRef}
        onClick={onClick}
        onPointerEnter={onHoverSfx}
        onPointerLeave={onHoverOffSfx}
      >
        {/* The art and the light over it lean toward the cursor together. */}
        <span className="logo-art" ref={targetRef}>
          <img src="/assets/hero/logo.webp" alt="" draggable={false} />
          <span className="logo-shine" aria-hidden="true">
            <span />
            <span />
          </span>
        </span>
      </a>
    </h1>
  );
}
