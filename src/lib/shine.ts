// The light that crosses the logo: two bands of soft holographic color, a wide
// one and a thinner one behind it, sliding from left to right. It plays when
// the intro lands the logo and whenever the logo is clicked. The bands' colors,
// widths and angle are .logo-shine in styles.css.
const DURATION = 2400; // one band's trip across, in ms
const TRAIL = 200; // how long after the wide band the thin one sets off
// Slow to leave, quick through the middle, soft to land.
const EASING = "cubic-bezier(0.65, 0, 0.2, 1)";

// `delay` is in ms. Returns the animations, so a caller can cancel them.
export function shineLogo(delay = 0): Animation[] {
  const bands = [...document.querySelectorAll<HTMLElement>(".logo-shine span")];
  // Starting again during a pass starts it over.
  for (const band of bands) for (const running of band.getAnimations()) running.cancel();

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // No travel: the light comes up in place and goes again.
    return bands.map((band) => band.animate({ opacity: [0, 0.7, 0] }, { delay, duration: 700, easing: "ease-in-out" }));
  }
  return bands.map((band, i) =>
    band.animate(
      { transform: ["translateX(-100%)", "translateX(100%)"], opacity: [1, 1] },
      { delay: delay + i * TRAIL, duration: DURATION, easing: EASING },
    ),
  );
}

// The same light crossing a few pieces of text as if they were one block,
// turning them blue as it goes: ahead of it each piece keeps the color it had.
// The light itself is [data-shine] in styles.css. Returns a function that cuts
// it short. The pieces should already be set to the color they end up.
const TEXT_DURATION = 2800;

export function shineText(pieces: HTMLElement[], colors: string[], duration = TEXT_DURATION): () => void {
  if (!pieces.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  pieces.forEach((piece) => piece.setAttribute("data-shine", ""));
  // offsetLeft and so on, so a piece still sliding into place counts as there.
  const boxes = pieces.map((el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }));
  const left = Math.min(...boxes.map((b) => b.x));
  const top = Math.min(...boxes.map((b) => b.y));
  const width = Math.max(...boxes.map((b) => b.x + b.w)) - left;
  const height = Math.max(...boxes.map((b) => b.y + b.h)) - top;

  const animations = pieces.map((piece, i) => {
    const x = left - boxes[i].x;
    const y = top - boxes[i].y;
    piece.style.setProperty("--shine-from", colors[i]);
    // Three blocks wide: blue, the light, then the old color. It slides from
    // showing its last third to showing its first.
    piece.style.backgroundSize = `${width * 3}px ${height}px`;
    return piece.animate(
      { backgroundPosition: [`${x - width * 2}px ${y}px`, `${x}px ${y}px`] },
      { duration, easing: EASING, fill: "both" },
    );
  });

  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    pieces.forEach((piece, i) => {
      piece.removeAttribute("data-shine");
      piece.style.removeProperty("--shine-from");
      piece.style.removeProperty("background-size");
      animations[i].cancel();
    });
  };
  Promise.all(animations.map((animation) => animation.finished)).then(end, end);
  return end;
}
