// Flies a post's framed image from the blog index into its place at the top of
// the post when one is opened.
//
// The index fades out and the post fades in (lib/route.ts), so neither page's
// own image can make the trip. Instead, on the click, a copy of the index's
// image is laid over it, outside both pages: in the document, so it rides
// along as the page glides to the top, and above the fading content. The
// index's own image hides under it.
//
// It sets off straight away, before the post has even loaded, toward where
// the post's image will be (worked out from the post's title, which is all
// that changes its place; see predict in Blog.tsx), so there's no dead pause
// at the start. When the post mounts, its image hides while the copy finishes
// the trip; if the guess was off, the copy bends toward the true spot from
// wherever it has got to, rather than starting over. Then the copy goes and
// the post's image shows.
//
// The copy's size is animated (not scaled), so the frame's ring and caption
// strip keep their exact thickness the whole way. The index's frame is a thin
// ring and the post's has the caption strip, so on the way the copy turns from
// one into the other (.cover-flight in views/pages.css).

type Rect = { left: number; top: number; width: number; height: number };

// The trip: a steep ease-out (iOS sheet-like), off the mark at once and
// settling softly, with no overshoot; long enough for a big element to cross
// the screen without hurrying.
const FLIGHT = 560;
const FLIGHT_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
// Correcting toward the true spot, or easing back to the index when a visit
// is called off: short, plain ease-out.
const SETTLE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const SETTLE_MIN = 200;
const RETURN = 280;
// If no post picks the copy up (the visit was called off, or went somewhere
// else), it's put back after this long.
const GIVE_UP = 6000;

type Morph = { path: string; copy: HTMLElement; source: HTMLElement; flight: Animation | null; giveUp: number };
let pending: Morph | null = null;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Where an element is on the page (not the screen), and its size.
export function pageRect(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return { left: r.left + window.scrollX, top: r.top + window.scrollY, width: r.width, height: r.height };
}

const frame = (rect: Rect) => ({
  left: `${rect.left}px`,
  top: `${rect.top}px`,
  width: `${rect.width}px`,
  height: `${rect.height}px`,
});

const near = (a: Rect, b: Rect) =>
  Math.abs(a.left - b.left) < 1.5 &&
  Math.abs(a.top - b.top) < 1.5 &&
  Math.abs(a.width - b.width) < 1.5 &&
  Math.abs(a.height - b.height) < 1.5;

// Freezes an animated copy where it is now, so a new animation can start from
// exactly there.
function holdWhereItIs(copy: HTMLElement, flight: Animation | null) {
  const here = pageRect(copy);
  flight?.cancel();
  Object.assign(copy.style, frame(here));
  return here;
}

// From the index, as the post at `path` is clicked. `source` is the index's
// framed image, already showing that post's picture; `predicted` is where the
// post's image will be on its page, if it could be worked out.
export function startCoverMorph(source: HTMLElement, path: string, predicted: Rect | null) {
  cancelCoverMorph(true);
  if (reduced()) return;
  const copy = source.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  copy.setAttribute("aria-hidden", "true");
  copy.classList.add("cover-flight");
  const from = pageRect(source);
  Object.assign(copy.style, frame(from));
  document.body.appendChild(copy);
  source.style.visibility = "hidden";
  if (predicted) {
    copy.getBoundingClientRect(); // drawn thin first, so the change eases
    copy.removeAttribute("data-thin");
  }
  const flight = predicted
    ? copy.animate([frame(from), frame(predicted)], { duration: FLIGHT, easing: FLIGHT_EASE, fill: "forwards" })
    : null;
  pending = { path, copy, source, flight, giveUp: window.setTimeout(() => cancelCoverMorph(), GIVE_UP) };
}

// The visit was called off (or went elsewhere): the copy eases back to the
// index's image, which then shows again (straight away with `now`, or if the
// index has already gone).
export function cancelCoverMorph(now = false) {
  const morph = pending;
  if (!morph) return;
  pending = null;
  window.clearTimeout(morph.giveUp);
  const { copy, source, flight } = morph;
  const finish = () => {
    copy.remove();
    source.style.visibility = "";
  };
  if (now || reduced() || !source.isConnected) {
    flight?.cancel();
    finish();
    return;
  }
  const here = holdWhereItIs(copy, flight);
  copy.toggleAttribute("data-thin", source.hasAttribute("data-thin"));
  const home = pageRect(source);
  if (near(here, home)) return finish();
  copy
    .animate([frame(here), frame(home)], { duration: RETURN, easing: SETTLE_EASE, fill: "forwards" })
    .finished.then(finish, finish);
}

// The path a flight is headed for, if one is under way.
export const coverMorphPath = () => pending?.path ?? null;

// The post's content fades in after the page change (html[data-route] in
// styles.css), its image with it. Handing over before that's done would show
// the image vanish and fade back in, so the copy stays on top until the page
// change is over, or this long at most.
const HANDOVER_WAIT = 2000;

// How visible an element really is: its own opacity times all of its
// ancestors' (the post's content fades in as a whole).
function shownAmount(el: Element) {
  let amount = 1;
  for (let node: Element | null = el; node && node !== document.documentElement; node = node.parentElement) {
    amount *= parseFloat(getComputedStyle(node).opacity);
  }
  return amount;
}

// Runs `run` once the post's own image would show in full: the page change
// is over and nothing it sits in is still fading. Never later than
// HANDOVER_WAIT.
function whenFullyShown(target: Element, run: () => void) {
  const started = performance.now();
  const check = () => {
    if (shownAmount(target) >= 0.99 || performance.now() - started > HANDOVER_WAIT) run();
    else window.setTimeout(check, 30);
  };
  whenPageSettled(check);
}

function whenPageSettled(run: () => void) {
  const html = document.documentElement;
  if (!html.dataset.route) return run();
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    observer.disconnect();
    window.clearTimeout(timer);
    run();
  };
  const observer = new MutationObserver(() => {
    if (!html.dataset.route) finish();
  });
  observer.observe(html, { attributes: true, attributeFilter: ["data-route"] });
  const timer = window.setTimeout(finish, HANDOVER_WAIT);
}

// From the post, once its framed image is on the page: the copy finishes its
// trip there, then, once the post has faded in under it, hands over.
export function landCoverMorph(target: HTMLElement, path: string) {
  const morph = pending;
  if (!morph || morph.path !== path) return;
  pending = null;
  window.clearTimeout(morph.giveUp);
  const { copy, flight } = morph;
  copy.toggleAttribute("data-thin", target.hasAttribute("data-thin"));
  target.style.visibility = "hidden";
  const to = pageRect(target);
  const done = () =>
    whenFullyShown(target, () => {
      target.style.visibility = "";
      copy.remove();
    });

  // Headed to the right spot already: let it arrive.
  const headedTo = flight ? (flight.effect as KeyframeEffect).getKeyframes().at(-1) : null;
  const aimedAt: Rect | null = headedTo
    ? {
        left: parseFloat(String(headedTo.left)),
        top: parseFloat(String(headedTo.top)),
        width: parseFloat(String(headedTo.width)),
        height: parseFloat(String(headedTo.height)),
      }
    : null;
  if (flight && aimedAt && near(aimedAt, to)) {
    flight.finished.then(done, done);
    return;
  }

  // Off course (or never set off): bend toward the true spot from wherever it
  // is, taking whatever time the trip had left, but never snapping.
  const left = flight ? Math.max(0, FLIGHT - Number(flight.currentTime ?? 0)) : 0;
  const here = holdWhereItIs(copy, flight);
  if (near(here, to)) return done();
  copy
    .animate([frame(here), frame(to)], { duration: Math.max(SETTLE_MIN, left), easing: SETTLE_EASE, fill: "forwards" })
    .finished.then(done, done);
}
