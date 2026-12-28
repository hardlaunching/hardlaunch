// Where the sky's moving parts are, kept outside React so a page change (which
// moves the sky into the new page partway through) never cuts a move short:
// - the white clouds' height (Clouds.tsx), lifted by --sky-lift rem;
// - the blog's and about page's three color waves (Waves.tsx), light blue, yellow and
//   pink, each from 0 (tucked in the clouds' edge) to 1 (at rest above it).
//
// Going to either of them the colors lift out of the clouds' edge one after
// the other, and the white comes up right behind them. Going anywhere else they
// sink back into it, pink first, while the clouds glide to the new page's height.

export const WAVES = 3;

// In ms from when things start moving (see `run`).
const ENTER = {
  stagger: 90, // apart enough to see each color set off
  color: 1300,
  // The clouds set off: just late enough that the colors are seen going up
  // first, ahead of the white, which would otherwise cover them the whole way.
  clouds: 160,
  cloudsRise: 1500,
};
const LEAVE = { stagger: 60, color: 800, clouds: 1000 };
// To or from the 404 page, a whole screen above the clouds.
const CLIMB = { over: 60, time: 1700 }; // rem, ms

const MAX_STEP = 1000 / 45;

type Ease = (t: number) => number;
const easeInOut: Ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
// The colors' own, and the clouds' with them: straight off, then slowing all
// the way to rest.
const easeOut: Ease = (t) => 1 - (1 - t) ** 4.5;

// A value and the moves it still has to make. Each move starts from wherever
// the value is by then, so one that's called off partway never jumps.
type Move = { at: number; time: number; to: number; ease: Ease; from?: number };
type Track = { value: number; moves: Move[] };

const lift: Track = { value: 0, moves: [] };
const waves: Track[] = Array.from({ length: WAVES }, () => ({ value: 0, moves: [] }));
const tracks = [lift, ...waves];
let frame = 0;
let elapsed = 0;
let goal = ""; // where everything is, or is on its way to

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
export function onSkyMotion(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const skyLift = () => lift.value; // rem
export const waveAt = (i: number) => waves[i].value;
export const wavesUp = () => waves.some((wave) => wave.value > 0);
export const skyMoving = () => frame !== 0;

function advance(track: Track) {
  while (track.moves.length) {
    const move = track.moves[0];
    if (elapsed < move.at) return;
    move.from ??= track.value;
    const t = Math.min(1, (elapsed - move.at) / move.time);
    track.value = t < 1 ? move.from + (move.to - move.from) * move.ease(t) : move.to;
    if (t < 1) return;
    track.moves.shift();
  }
}

// With `settled`, nothing moves until frames are coming steadily: a page that
// has only just been put up drops a few, which would show as a freeze.
const STEADY = 28; // ms
const PATIENCE = 24; // frames
function run(settled: boolean) {
  cancelAnimationFrame(frame);
  elapsed = 0;
  let last = 0;
  let steady = settled ? 0 : 2;
  let waited = 0;
  // Each frame moves on by the time since the last, but no more than MAX_STEP,
  // so a slow frame (the new page mounting) slows things for a moment instead
  // of making them jump.
  const step = (now: number) => {
    if (steady < 2 && waited++ < PATIENCE) {
      steady = last && now - last < STEADY ? steady + 1 : 0;
      last = now;
      frame = requestAnimationFrame(step);
      return;
    }
    if (last) elapsed += Math.min(now - last, MAX_STEP);
    last = now;
    tracks.forEach(advance);
    frame = tracks.some((track) => track.moves.length) ? requestAnimationFrame(step) : 0;
    notify();
  };
  frame = requestAnimationFrame(step);
}

// Straight to where the page wants everything.
export function placeSky(to: number, colors: boolean) {
  cancelAnimationFrame(frame);
  frame = 0;
  goal = `${to} ${colors}`;
  for (const track of tracks) track.moves = [];
  lift.value = to;
  for (const wave of waves) wave.value = colors ? 1 : 0;
  notify();
}

// The same, as a move. Already on its way there, it carries on. `now` sets off
// on the next frame, without waiting for frames to come steadily (see `run`).
export function moveSky(to: number, colors: boolean, now = false) {
  if (goal === `${to} ${colors}`) return;
  goal = `${to} ${colors}`;
  const recolor = colors || wavesUp();
  if (colors) {
    lift.moves = [{ at: ENTER.clouds, time: ENTER.cloudsRise, to, ease: easeOut }];
    waves.forEach((wave, i) => {
      wave.moves = [{ at: i * ENTER.stagger, time: ENTER.color, to: 1, ease: easeOut }];
    });
  } else {
    const time = Math.abs(to - lift.value) > CLIMB.over ? CLIMB.time : LEAVE.clouds;
    // Back from the 404 page they come up fast, to be there before the page's
    // own white scrolls or fades into view.
    lift.moves = [{ at: 0, time, to, ease: wavesUp() || lift.value < -CLIMB.over ? easeOut : easeInOut }];
    waves.forEach((wave, i) => {
      wave.moves = wave.value ? [{ at: (WAVES - 1 - i) * LEAVE.stagger, time: LEAVE.color, to: 0, ease: easeOut }] : [];
    });
  }
  run(recolor && !now);
}
