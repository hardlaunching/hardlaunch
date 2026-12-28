import { Missing } from "../../views/Missing";

// Every address no other page has. Next would show app/not-found.tsx for these
// without this, but as a site of its own: every link out of it would reload the
// whole page, cutting the sky's move short.
export const metadata = { title: "Page not found" };

// None known ahead; each is built, as a static page, when it's first asked for.
export const generateStaticParams = () => [];

export default function MissingPage() {
  return <Missing />;
}
