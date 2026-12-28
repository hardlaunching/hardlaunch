"use client";

import dynamic from "next/dynamic";

// Browser only: the page opens on a WebGL present, so there's nothing worth
// rendering on the server.
export const HolidayLoader = dynamic(() => import("./Holiday").then((m) => m.Holiday), { ssr: false });
