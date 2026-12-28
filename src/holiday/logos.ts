import { LOGOS } from "../lib/assets.generated";

// The client logos, the same ones that float on the main site, as image URLs.
export const LOGO_URLS = Object.values(LOGOS).map((svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`);
