"use client";

import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BottomBlur } from "./BottomBlur";
import { Cursor } from "./Cursor";
import { Footer } from "./Footer";
import { Logo } from "./Logo";
import { RisoPanel } from "./RisoPanel";
import { Sidebar, type Section } from "./Sidebar";
import { Sky, syncSkyLift } from "./Sky";
import { SoundToggle } from "./SoundToggle";
import { TopBlur } from "./TopBlur";
import { isIntroPending, playIntro } from "../lib/intro";
import { RISO_PANEL, initRiso } from "../lib/riso";
import { arrived, bindRouter, parseRoute, useHeading } from "../lib/route";

// Live tuning controls, in development only (see DevDials.tsx).
const DevDials =
  process.env.NODE_ENV !== "production" ? dynamic(() => import("./DevDials"), { ssr: false }) : null;

// Everything every page shares, from the root layout: it stays mounted between
// pages, so the sky, logo, menu and sound setting carry over and only <main>
// changes (see lib/route.ts for the fade between pages).
export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const route = parseRoute(pathname);
  const home = route.page === "home";

  // Hand Next's router to the page transitions, and tell them each time a new
  // page is on screen, before it's painted, so they pick up from there.
  // Bound once: Next can hand out a new router object on Back and Forward, and
  // rebinding then would cut the page change short.
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  useEffect(() => bindRouter(() => routerRef.current), []);
  useLayoutEffect(() => arrived(pathname), [pathname]);

  useLayoutEffect(() => initRiso(), []);

  // The logo can grow to full size only on the home page, and not while the
  // page is on its way somewhere else: leaving the home page, or gliding down
  // it to an anchor (Launches).
  const heading = useHeading() ?? pathname;
  const headingHome = !heading.includes("#") && parseRoute(heading).page === "home";
  // The clouds sit higher on the blog (its list and its posts); they move as
  // soon as a page change heads there (or away), sliding into place as part
  // of it.
  const headingTo = parseRoute(heading.split("#")[0]).page;
  const lifted = headingTo === "blog" || headingTo === "post";
  const firstLift = useRef(true);
  useLayoutEffect(() => {
    if (lifted) document.documentElement.dataset.sky = "lifted";
    else delete document.documentElement.dataset.sky;
    // In place on first load; a glide on every change after that.
    syncSkyLift(!firstLift.current);
    firstLift.current = false;
  }, [lifted]);
  const [section, setSection] = useState<Section>("hero");
  const logoRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (isIntroPending()) return playIntro();
  }, []);

  // On the home page, the section crossing the middle of the viewport is the
  // current one.
  useEffect(() => {
    const launches = home && document.getElementById("launches");
    if (!launches) return;
    const update = () =>
      setSection(launches.getBoundingClientRect().top <= window.innerHeight / 2 ? "launches" : "hero");
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [home]);

  // Everything outside <main> stays put between pages: the sky moves into the
  // new page (Sky.tsx), the logo shrinks or grows to its place, and only the
  // page's own content fades over (see navigate in lib/route.ts).
  return (
    <>
      <Sky logoRef={logoRef} />
      <TopBlur />
      <BottomBlur />
      <Logo logoRef={logoRef} compact={!home || !headingHome} />
      <Sidebar active={home ? section : route.page === "about" ? "about" : route.page === "missing" ? undefined : "blog"} />
      <SoundToggle />
      <main className={home ? undefined : "page"}>{children}</main>
      <Footer />
      {RISO_PANEL && <RisoPanel />}
      <Cursor />
      {DevDials && <DevDials />}
    </>
  );
}
