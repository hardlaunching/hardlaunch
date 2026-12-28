// The landing page's tagline plays over a long pinned stretch of scroll
// (Tagline.tsx). Going straight to something below it (the menu's Launches, a
// company's pill on a card) would race through all of that, so whatever is
// about to scroll there calls skipTagline() first: the tagline goes to how it
// ends up and its stretch is taken out of the page, straight away.
let skip: (() => void) | null = null;

export function skipTagline() {
  skip?.();
}

// Called by the tagline while it's on the page. Returns a cleanup.
export function onSkipTagline(run: () => void) {
  skip = run;
  return () => {
    if (skip === run) skip = null;
  };
}
