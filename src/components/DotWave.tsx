"use client";

import { useEffect, useRef } from "react";

// A halftone loading indicator: small dots over the whole box, rounded like the
// box itself, with a wave of bigger ones crossing it. Printed in the text color
// on whatever is behind. The brand site has it too, with its siblings
// (hl-brand/src/lib/halftoneLoaders.ts).
const PITCH = 6; // CSS px between dots
const ANGLE = (-27 * Math.PI) / 180; // the clouds' screen angle (lib/riso.ts)
const REST = 0.05; // the least ink a dot gets, between waves
const CREST = 0.8; // the most, at the top of one
const LENGTH = 214; // CSS px from one wave to the next
const PERIOD = 1960; // ms for a wave to reach the next one's place
const SLANT = 0.45; // how far the wave leans; 0 is upright
const FPS = 30;

export function DotWave({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let dots: { x: number; y: number; phase: number }[] = [];
    let ink = "";
    let density = 1;
    let frame = 0;
    let last = 0;
    let onScreen = false;

    const draw = (now: number) => {
      ctx.setTransform(density, 0, 0, density, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = ink;
      ctx.beginPath();
      for (const { x, y, phase } of dots) {
        const wave = 0.5 + 0.5 * Math.sin((phase - now / PERIOD) * Math.PI * 2);
        const r = Math.sqrt(REST + (CREST - REST) * wave ** 3) * 0.5 * PITCH;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    };

    // The turned grid's dots that fit whole inside the rounded box.
    const measure = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      density = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      const style = getComputedStyle(canvas);
      ink = style.color;
      const halfW = width / 2 - PITCH / 2;
      const halfH = height / 2 - PITCH / 2;
      const corner = Math.max(0, Math.min(parseFloat(style.borderTopLeftRadius) || 0, halfW, halfH));
      const reach = Math.ceil(Math.hypot(width, height) / 2 / PITCH);
      dots = [];
      for (let i = -reach; i <= reach; i++) {
        for (let j = -reach; j <= reach; j++) {
          const x = (i * Math.cos(ANGLE) - j * Math.sin(ANGLE)) * PITCH;
          const y = (i * Math.sin(ANGLE) + j * Math.cos(ANGLE)) * PITCH;
          const outX = Math.abs(x) - halfW + corner;
          const outY = Math.abs(y) - halfH + corner;
          if (outX > corner || outY > corner || Math.hypot(Math.max(outX, 0), Math.max(outY, 0)) > corner) continue;
          dots.push({ x: x + width / 2, y: y + height / 2, phase: (x + y * SLANT) / LENGTH });
        }
      }
      draw(performance.now());
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 1000 / FPS - 2) return;
      last = now;
      draw(now);
    };
    // Runs only while it's on screen, and holds still for reduced motion.
    const run = () => {
      cancelAnimationFrame(frame);
      if (onScreen && !reduced.matches) frame = requestAnimationFrame(tick);
    };

    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      run();
    });
    visibility.observe(canvas);
    reduced.addEventListener("change", run);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      visibility.disconnect();
      reduced.removeEventListener("change", run);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
