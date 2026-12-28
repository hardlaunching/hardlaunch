import { Suspense } from "react";
import { notFound } from "next/navigation";
import { NotFoundPage } from "./NotFound";

// What a page returns when there's nothing at its address: the 404 page, with a
// real 404 status. Calling notFound() straight from the page would send the
// browser an empty one, white until the site's scripts put the 404 page up; from
// inside a Suspense, the page is sent already drawn. (The status is still a 404
// because these pages are built as static ones, not streamed.)
export function Missing() {
  return (
    <>
      <NotFoundPage />
      <Suspense fallback={null}>
        <Signal />
      </Suspense>
    </>
  );
}

function Signal(): never {
  notFound();
}
