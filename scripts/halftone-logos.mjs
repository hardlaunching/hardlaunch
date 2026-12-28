// Prints the tagline's logos (public/assets/tagline/*.svg) in halftone, into
// public/assets/tagline/halftone: dots of the brand's blue (or the pale yellow
// or pink of a -yellow or -pink one) on an upright grid,
// each sized by how dark the logo is there, like the about page's unicorn and
// team photos (RunningUnicorn.tsx, HalftonePhoto.tsx). Only for when a logo is
// added or changed: `node scripts/halftone-logos.mjs`. (sharp comes with Next.)
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const ACROSS = 26; // dots across; also in .tagline-logo[data-halftone] in styles.css
const DOT = 0.5; // the biggest dot's radius, as a share of the spacing
const FAINTEST = 0.3; // the least ink on the logo, so its light side keeps its shape
const INK = "#00aeff"; // --blue
// For the ones whose names end in a color: a bit deeper than the logos' own, as
// the white between the dots makes them paler.
const INKS = { yellow: "#ffe04d", pink: "#ff90e2" };
const FINE = 12; // px sampled across each dot

const from = join(import.meta.dirname, "../public/assets/tagline");
const to = join(from, "halftone");
mkdirSync(to, { recursive: true });

for (const file of readdirSync(from).filter((name) => name.endsWith(".svg"))) {
  const size = ACROSS * FINE;
  const data = await sharp(join(from, file), { density: 300 })
    .resize(size, size, { fit: "contain", background: "#0000" })
    .ensureAlpha()
    .raw()
    .toBuffer();

  // How much of each dot's cell the logo covers, and how light it is there.
  const cells = Array.from({ length: ACROSS * ACROSS }, (_, i) => {
    let alpha = 0;
    let light = 0;
    for (let p = 0; p < FINE * FINE; p++) {
      const x = (i % ACROSS) * FINE + (p % FINE);
      const y = Math.floor(i / ACROSS) * FINE + Math.floor(p / FINE);
      const at = (y * size + x) * 4;
      const a = data[at + 3] / 255;
      alpha += a;
      light += (a * (0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2])) / 255;
    }
    return { cover: alpha / (FINE * FINE), light: alpha ? light / alpha : 1 };
  });

  // The logo's own range of grays is stretched to the full range of ink.
  const grays = cells.filter(({ cover }) => cover > 0.5).map(({ light }) => light).sort((a, b) => a - b);
  const low = grays[Math.floor(grays.length * 0.05)];
  const high = grays[Math.floor(grays.length * 0.95)];
  const dots = cells.flatMap(({ cover, light }, i) => {
    const dark = 1 - Math.min(1, Math.max(0, (light - low) / Math.max(0.05, high - low)));
    const r = Math.sqrt((FAINTEST + (1 - FAINTEST) * dark) * cover) * DOT;
    if (r < 0.14) return [];
    const n = r.toFixed(2);
    const d = (2 * r).toFixed(2);
    return `M${((i % ACROSS) + 0.5 - r).toFixed(2)} ${Math.floor(i / ACROSS) + 0.5}a${n} ${n} 0 1 0 ${d} 0a${n} ${n} 0 1 0-${d} 0`;
  });
  const ink = INKS[file.match(/-(\w+)\.svg$/)?.[1]] ?? INK;
  writeFileSync(
    join(to, file),
    `<svg width="100" height="100" viewBox="0 0 ${ACROSS} ${ACROSS}" fill="${ink}" xmlns="http://www.w3.org/2000/svg"><path d="${dots.join("")}"/></svg>\n`,
  );
}
