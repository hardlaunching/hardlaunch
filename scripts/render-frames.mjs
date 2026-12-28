// Renders the site's shaded SVG art to .webp beside it, several times its size.
// Its shading is SVG filters, which Safari draws at one pixel per CSS pixel, so
// they look pixelated on phones, and which every browser works out again each
// time anything near them repaints: for the logo, which shrinks as the page
// scrolls, that was every frame. (A few others are laid out larger and scaled
// down instead: see .social img in styles.css.)
// Run it after changing any of these: `node scripts/render-frames.mjs`, or with
// names to do only those: `node scripts/render-frames.mjs video team`. It draws
// them in Chrome, so they look just as the SVGs do. (sharp comes with Next.)
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const root = new URL("../public/", import.meta.url).pathname;

// Each SVG, and how many times its own size it's drawn: enough for the largest
// it's shown, on a screen with 3 pixels to a CSS pixel.
const ART = {
  "assets/frames/cover": 4,
  "assets/frames/thin": 4,
  "assets/frames/video": 4,
  "assets/frames/site": 4,
  "assets/frames/zine": 4,
  "assets/frames/team": 4,
  "assets/cursors/prev": 6,
  "assets/cursors/next": 6,
  "assets/hero/logo": 4,
  "assets/hero/nav-launches": 6,
  "assets/hero/nav-news": 6,
  "assets/hero/nav-about": 6,
  "assets/stickers_hl/sticker1": 6,
  "assets/stickers_hl/sticker5": 6,
  "holiday/wordmark-3d": 4,
  "holiday/wordmark-snow": 4,
  "holiday/icons/heart": 4,
};

// Lossless, but for the ones with so much shading that they would be heavy.
const LOSSY = new Set(["assets/hero/logo", "holiday/wordmark-3d"]);

const only = process.argv.slice(2);
const work = mkdtempSync(join(tmpdir(), "frames-"));

async function render(path, scale) {
  const name = basename(path);
  const svg = readFileSync(join(root, `${path}.svg`), "utf8");
  const [, w, h] = svg.match(/<svg[^>]*?\swidth="([\d.]+)" height="([\d.]+)"/).map(Number);
  // To whole pixels: a hair off its own size when that isn't one.
  const width = Math.round(w * scale);
  const height = Math.round(h * scale);
  const page = join(work, `${name}.html`);
  const shot = join(work, `${name}.png`);
  writeFileSync(
    page,
    `<!DOCTYPE html><style>*{margin:0}svg{display:block;width:${width / scale}px;height:${height / scale}px}</style>${svg.replace("<svg", '<svg preserveAspectRatio="none"')}`,
  );
  await promisify(execFile)(CHROME, [
    "--headless", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${join(work, `${name}-profile`)}`,
    "--default-background-color=00000000", `--force-device-scale-factor=${scale}`,
    "--window-size=600,600", `--screenshot=${shot}`, `file://${page}`,
  ], { timeout: 40000 });
  const { size } = await sharp(shot)
    .extract({ left: 0, top: 0, width, height })
    .webp(LOSSY.has(path) ? { quality: 90, alphaQuality: 100 } : { lossless: true })
    .toFile(join(root, `${path}.webp`));
  console.log(`${path}.webp ${width}x${height}, ${size} bytes`);
}

try {
  const list = Object.entries(ART).filter(([path]) => !only.length || only.includes(basename(path)));
  // Three at a time, each its own Chrome.
  const next = async () => {
    for (let item = list.shift(); item; item = list.shift()) await render(...item);
  };
  await Promise.all([next(), next(), next()]);
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
