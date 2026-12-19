"use client";

import { useEffect, useRef } from "react";
import { useRiso } from "../lib/riso";

// A picture printed riso style, in the site's blue on white paper, with the
// same halftone screen as the sky (Clouds.tsx): a grid of dots at the riso
// settings' spacing and angle, each sized by how dark the picture is there,
// so full ink closes the gaps completely and white leaves bare paper. Drawn
// once on a canvas (and again when its size changes), covering its box like
// `object-fit: cover`. Not in use for now; kept for later.

// Contrast on the picture's grays before they become ink, around the middle,
// a curve on the ink (above 1 keeps midtones lighter), and the most ink any
// spot gets, below 1 so even the darkest parts stay dots with paper between
// them rather than flooding solid.
const CONTRAST = 1.15;
const INK_GAMMA = 1.2;
const MAX_INK = 0.78;
const LEVELS = 0.03;

type Print = {
  context: CanvasRenderingContext2D;
  dpr: number;
  width: number;
  height: number;
  cell: number;
  cos: number;
  sin: number;
  cells: Float32Array; // per cell: u, v, dot radius
  ink: string;
};

// `pool`: the least ink the middle of the picture gets, in the same dots, so
// white text set over it reads even where the picture is light. Full at the
// very middle, fading out towards the edges; darker parts are left as they are.
// `light`: where the picture's middle gray lands, from 0 (all ink) to 1 (all
// paper); 0.5 prints as much paper as ink, higher opens up the highlights and
// midtones, as for faces. `contrast` overrides CONTRAST.

export function RisoImage({
  src,
  pool = 0,
  light = 0.5,
  contrast = CONTRAST,
  className,
  ...rest
}: {
  src: string;
  pool?: number;
  light?: number;
  contrast?: number;
  className?: string;
} & Record<
  `data-${string}`,
  unknown
>) {
  const ref = useRef<HTMLCanvasElement>(null);
  const riso = useRiso();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let cancelled = false;
    let print: Print | null = null;
    const image = new Image();
    image.src = src;

    const draw = () => {
      if (cancelled || !image.naturalWidth) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const context = canvas.getContext("2d");
      if (!context) return;

      // The picture, cropped to cover the box, shrunk to one pixel per cell
      // of the screen (a little finer, for the rotated grid), to read its
      // grays from.
      const cell = Math.max(1.5, riso.cell);
      const cols = Math.ceil((width / cell) * 1.5);
      const rows = Math.ceil((height / cell) * 1.5);
      const sample = document.createElement("canvas");
      sample.width = cols;
      sample.height = rows;
      const sampler = sample.getContext("2d", { willReadFrequently: true });
      if (!sampler) return;
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const cropW = width / scale;
      const cropH = height / scale;
      sampler.drawImage(
        image,
        (image.naturalWidth - cropW) / 2,
        (image.naturalHeight - cropH) / 2,
        cropW,
        cropH,
        0,
        0,
        cols,
        rows,
      );
      const pixels = sampler.getImageData(0, 0, cols, rows).data;
      const grays = new Float32Array(cols * rows);
      for (let i = 0; i < grays.length; i++) {
        grays[i] = (0.2126 * pixels[i * 4] + 0.7152 * pixels[i * 4 + 1] + 0.0722 * pixels[i * 4 + 2]) / 255;
      }
      // Each picture's own range of grays, stretched to the full range (its
      // darkest and lightest few percent left out), so a dark film shows its
      // shapes in the size of the dots rather than printing as a flat field.
      const sorted = Float32Array.from(grays).sort();
      const low = sorted[Math.floor(sorted.length * LEVELS)];
      const high = sorted[Math.floor(sorted.length * (1 - LEVELS))];
      const span = Math.max(0.05, high - low);
      // And bent so its middle gray lands at `light` (halfway: as much paper
      // as ink), however dark or light it is overall.
      const median = Math.min(0.95, Math.max(0.05, (sorted[Math.floor(sorted.length / 2)] - low) / span));
      const bend = Math.log(light) / Math.log(median);
      const inkAt = (x: number, y: number) => {
        const i =
          Math.min(rows - 1, Math.max(0, Math.floor((y / height) * rows))) * cols +
          Math.min(cols - 1, Math.max(0, Math.floor((x / width) * cols)));
        const gray = Math.pow(Math.min(1, Math.max(0, (grays[i] - low) / span)), bend);
        const contrasted = Math.min(1, Math.max(0, (gray - 0.5) * contrast + 0.5));
        const ink = Math.pow(1 - contrasted, INK_GAMMA) * MAX_INK;
        // The pool: an ellipse over the middle, full to the middle and gone by its rim.
        const dx = (x / width - 0.5) / 0.5;
        const dy = (y / height - 0.5) / 0.42;
        const falloff = pool * (1 - Math.min(1, Math.hypot(dx, dy)) ** 2);
        return Math.max(ink, falloff) * riso.density;
      };

      // Each cell of the rotated grid: its place in the screen's own
      // coordinates (turned by its angle) and the size of its dot.
      const angle = (riso.angle * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const reach = Math.hypot(width, height);
      const max = Math.SQRT1_2 * cell; // full ink: the dots meet across the cell's diagonal
      const list: number[] = [];
      for (let v = -reach; v < reach; v += cell) {
        for (let u = -reach; u < reach; u += cell) {
          const cu = u + cell / 2;
          const cv = v + cell / 2;
          // The cell's middle, turned back from the screen's angle onto the page.
          const x = cu * cos - cv * sin;
          const y = cu * sin + cv * cos;
          if (x < -cell || y < -cell || x > width + cell || y > height + cell) continue;
          list.push(u, v, Math.sqrt(inkAt(x, y)) * max);
        }
      }
      print = {
        context,
        dpr,
        width,
        height,
        cell,
        cos,
        sin,
        cells: Float32Array.from(list),
        ink: getComputedStyle(canvas).getPropertyValue("--blue").trim() || "#00aeff",
      };
      render();
    };

    // Paper, then a dot of ink in each cell.
    const render = () => {
      if (!print) return;
      const { context, dpr, width, height, cell, cos, sin, cells, ink } = print;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      // Drawn in the grid's own coordinates, turned by its angle.
      context.setTransform(dpr * cos, dpr * sin, -dpr * sin, dpr * cos, 0, 0);
      context.fillStyle = ink;
      context.beginPath();
      for (let i = 0; i < cells.length; i += 3) {
        const radius = cells[i + 2];
        if (radius < 0.15) continue;
        const cu = cells[i] + cell / 2;
        const cv = cells[i + 1] + cell / 2;
        context.moveTo(cu + radius, cv);
        context.arc(cu, cv, radius, 0, Math.PI * 2);
      }
      context.fill();
    };

    image.onload = draw;
    if (image.complete) draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [src, pool, light, contrast, riso.cell, riso.angle, riso.density]);

  return <canvas ref={ref} className={className} aria-hidden="true" {...rest} />;
}
