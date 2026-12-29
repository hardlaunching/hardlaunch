// The landing page's tagline plays by itself when it comes into view (Tagline.tsx).
// Going straight to something below it (the menu's Launches, a company's pill on a
// card) would set it off on the way by, so whatever is about to scroll there calls
// passTagline() first: it stays as it is until the page is still again, and plays,
// or carries on, once it's scrolled to.
let pass: (() => void) | null = null;

export function passTagline() {
  pass?.();
}

// Called by the tagline while it's on the page. Returns a cleanup.
export function onPassTagline(run: () => void) {
  pass = run;
  return () => {
    if (pass === run) pass = null;
  };
}
