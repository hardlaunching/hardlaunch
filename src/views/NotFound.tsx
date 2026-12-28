"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";
import { markMissing } from "../lib/route";
import { PageHeader } from "./PageHeader";

// The 404 page: the clouds sink out of sight as the page climbs into the open
// sky (html[data-sky="above"]), with only this in it. The logo and side menu
// are the way back. The floating logos, footer and social buttons are hidden by `.not-found` being
// on the page (pages.css).
export function NotFoundPage() {
  const path = usePathname();
  // A post that doesn't exist has a post's address, so Shell.tsx has to be told.
  useLayoutEffect(() => markMissing(path), [path]);
  return (
    <>
      <PageHeader />
      <section className="page-body not-found">
        <p>404</p>
        <p>Page not found</p>
      </section>
    </>
  );
}
