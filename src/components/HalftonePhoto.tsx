"use client";

import { useEffect, useRef } from "react";

// A photo of someone printed in two tones, like the running unicorn
// (RunningUnicorn.tsx): dots of one ink on an upright grid, each sized by how
// dark the photo is there, on bare paper. Only the person is printed: `shape` is
// their silhouette, and everything outside it is left blank. The ink is the
// text color and the paper is whatever is behind the canvas. Drawn once, and
// again when its size changes.

const ACROSS = 56; // about how many dots across; as closely spaced as the unicorn's
const DOT = 0.52; // the biggest dot's radius, as a share of the spacing
const FAINTEST = 0.07; // the least ink on the person, so white clothes keep their edge
const LEVELS = 0.03; // share of their darkest and lightest parts let go to full ink and bare paper

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

const load = async (src: string) => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};

// An image's pixels, shrunk to one for each dot.
const sample = (image: HTMLImageElement, size: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, size, size);
  return ctx.getImageData(0, 0, size, size).data;
};

// How much ink each dot gets, from 0 to 1.
const inks = (photo: Uint8ClampedArray, shape: Uint8ClampedArray) => {
  const grays = Float32Array.from({ length: photo.length / 4 }, (_, i) =>
    (0.2126 * photo[i * 4] + 0.7152 * photo[i * 4 + 1] + 0.0722 * photo[i * 4 + 2]) / 255,
  );
  // The person's own range of grays is stretched to the full range, and bent so
  // their middle gray prints as about half ink, however the photo was lit.
  const person = grays.filter((_, i) => shape[i * 4 + 3] > 128).sort();
  if (!person.length) return grays.fill(0);
  const low = person[Math.floor(person.length * LEVELS)];
  const span = Math.max(0.05, person[Math.floor(person.length * (1 - LEVELS))] - low);
  const middle = clamp((person[person.length >> 1] - low) / span, 0.05, 0.95);
  const bend = clamp(Math.log(0.5) / Math.log(middle), 0.45, 1.6);
  return grays.map((gray, i) => {
    const ink = 1 - clamp((gray - low) / span) ** bend;
    return Math.max(ink, FAINTEST) * (shape[i * 4 + 3] / 255);
  });
};

export function HalftonePhoto({ src, shape, className }: { src: string; shape: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let images: HTMLImageElement[] = [];
    let cancelled = false;

    const draw = () => {
      const size = Math.round(canvas.clientWidth * (window.devicePixelRatio || 1));
      if (!images.length || !size) return;
      // Whole pixels between dots, so they're all alike; the grid is centered,
      // its outer dots running off the edges.
      const pitch = Math.max(3, Math.round(size / ACROSS));
      const count = Math.ceil(size / pitch);
      const start = Math.floor((size - count * pitch) / 2);
      const [photo, outline] = images.map((image) => sample(image, count));
      if (!photo || !outline) return;
      const ink = inks(photo, outline);
      canvas.width = canvas.height = size; // clears it
      ctx.fillStyle = getComputedStyle(canvas).color;
      ctx.beginPath();
      ink.forEach((amount, i) => {
        const radius = Math.sqrt(amount) * DOT * pitch;
        if (radius < 0.3) return;
        const x = start + ((i % count) + 0.5) * pitch;
        const y = start + (Math.floor(i / count) + 0.5) * pitch;
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      });
      ctx.fill();
    };

    Promise.all([load(src), load(shape)]).then(
      (loaded) => {
        if (cancelled) return;
        images = loaded;
        draw();
      },
      () => {}, // no picture: just the paper
    );
    const sizes = new ResizeObserver(draw);
    sizes.observe(canvas);
    return () => {
      cancelled = true;
      sizes.disconnect();
    };
  }, [src, shape]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
