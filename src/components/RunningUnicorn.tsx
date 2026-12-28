"use client";

import { useEffect, useRef } from "react";
import { UNICORN_COLS, UNICORN_FRAMES, UNICORN_ROWS } from "../data/unicornFrames";

// A halftone unicorn galloping in place, like Muybridge's horse: ten frames, cut
// from one to the next with nothing in between. The dots sit on one grid, so
// they only switch on and off. Drawn in the text color, as wide as its box.
const FPS = 10;
const DOT = 0.42; // a dot's radius, as a share of the spacing

export function RunningUnicorn({ className }: { className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!box || !canvas || !ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let pitch = 0; // canvas px between dots, always whole, so they're all alike
    let timer = 0;
    let onScreen = false;

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = getComputedStyle(box).color;
      ctx.beginPath();
      UNICORN_FRAMES[frame].forEach((row, r) => {
        for (let c = 0; c < UNICORN_COLS; c++) {
          if (!((parseInt(row[c >> 2], 16) >> (3 - (c & 3))) & 1)) continue;
          const x = (c + 0.5) * pitch;
          const y = (r + 0.5) * pitch;
          ctx.moveTo(x + DOT * pitch, y);
          ctx.arc(x, y, DOT * pitch, 0, Math.PI * 2);
        }
      });
      ctx.fill();
    };

    const measure = () => {
      const density = window.devicePixelRatio || 1;
      const next = Math.max(1, Math.floor((box.clientWidth * density) / UNICORN_COLS));
      if (next !== pitch) {
        pitch = next;
        canvas.width = UNICORN_COLS * pitch;
        canvas.height = UNICORN_ROWS * pitch;
      }
      canvas.style.width = `${canvas.width / density}px`;
      canvas.style.height = `${canvas.height / density}px`;
      draw();
    };

    // Runs only while it's on screen, and holds still for reduced motion.
    const run = () => {
      window.clearInterval(timer);
      if (!onScreen || reduced.matches) return;
      timer = window.setInterval(() => {
        frame = (frame + 1) % UNICORN_FRAMES.length;
        draw();
      }, 1000 / FPS);
    };

    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(box);
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      run();
    });
    visibility.observe(box);
    reduced.addEventListener("change", run);
    return () => {
      window.clearInterval(timer);
      sizes.disconnect();
      visibility.disconnect();
      reduced.removeEventListener("change", run);
    };
  }, []);

  return (
    <div ref={boxRef} className={className} aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
