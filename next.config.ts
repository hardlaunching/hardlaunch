import type { NextConfig } from "next";
import { withDialKit } from "dialkit/next";

// Files in public/ are otherwise checked with the server again on every visit.
// Their names don't change when their contents do, so assets are only trusted
// for a day, then shown from cache once more while a fresh copy is fetched.
// Fonts never change under the same name. Not in development, where an asset
// that's just been replaced should show straight away.
const nextConfig: NextConfig = {
  // Where the holiday page sends its claims (src/holiday/submit.ts). It keeps the
  // name it had under Vite, so the value already set for the live site still works.
  env: { VITE_HOLIDAY_ENDPOINT: process.env.VITE_HOLIDAY_ENDPOINT },
  redirects: async () => [{ source: "/holiday", destination: "/holidays", permanent: false }],
  headers: async () => process.env.NODE_ENV !== "production" ? [] : [
    {
      source: "/assets/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
    },
    {
      source: "/fonts/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
  ],
};

// withDialKit: lets the DialKit panel's Save write tuned values back to source.
// It only does anything in development.
export default withDialKit(nextConfig);
