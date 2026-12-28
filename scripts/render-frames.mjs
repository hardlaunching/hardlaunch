// Renders the picture frames that are stretched as border images (cover.svg and
// thin.svg in public/assets/frames) to .webp beside them, at 4x. Their inner
// shadows are SVG filters, which the browser would otherwise work out again,
// for all nine pieces of every frame, each time anything near one repaints.
// Run it after changing either: `node scripts/render-frames.mjs`. It draws them
// in Chrome, so they look just as the SVGs do. (sharp comes with Next.)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SCALE = 4;
const dir = new URL("../public/assets/frames/", import.meta.url).pathname;
const work = mkdtempSync(join(tmpdir(), "frames-"));

try {
  for (const name of ["cover", "thin"]) {
    const svg = readFileSync(join(dir, `${name}.svg`), "utf8");
    const [, width, height] = svg.match(/width="(\d+)" height="(\d+)"/).map(Number);
    const page = join(work, `${name}.html`);
    const shot = join(work, `${name}.png`);
    writeFileSync(page, `<!DOCTYPE html><style>*{margin:0}svg{display:block}</style>${svg}`);
    execFileSync(CHROME, [
      "--headless", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${join(work, "profile")}`,
      "--default-background-color=00000000", `--force-device-scale-factor=${SCALE}`,
      "--window-size=600,600", `--screenshot=${shot}`, `file://${page}`,
    ], { stdio: "ignore", timeout: 40000 });
    const { size } = await sharp(shot)
      .extract({ left: 0, top: 0, width: width * SCALE, height: height * SCALE })
      .webp({ lossless: true })
      .toFile(join(dir, `${name}.webp`));
    console.log(`${name}.webp ${width * SCALE}x${height * SCALE}, ${size} bytes`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
