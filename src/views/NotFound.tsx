"use client";

import { onLinkClick } from "../lib/route";

// The 404 page's way out, through the same page change as every other link.
export function BackHome() {
  return (
    <a className="page-back" href="/" onClick={onLinkClick}>
      ← Home
    </a>
  );
}
