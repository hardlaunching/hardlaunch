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
import { Sky, syncSky } from "./Sky";
import { Socials } from "./Socials";
import { SoundToggle } from "./SoundToggle";
import { TopBlur } from "./TopBlur";
import { DIALS } from "../lib/dials";
import { isIntroPending, playIntro } from "../lib/intro";
import { RISO_PANEL, initRiso } from "../lib/riso";
import { arrived, bindRouter, parseRoute, useHeading, useMissing, type Route } from "../lib/route";

// The menu item to mark: where a page change is headed, as soon as it starts,
// so the pill doesn't wait for the old page to fade out; otherwise the page
// that's showing (on the home page, the section scrolled to).
function menuSection(heading: string | null, homeSection: Section | undefined, route: Route): Section | undefined {
  if (heading) {
    const [path, hash] = heading.split("#");
    const to = parseRoute(path);
    if (to.page === "home") return hash === "launches" ? "launches" : "hero";
    route = to;
  } else if (route.page === "home") return homeSection;
  return route.page === "about" ? "about" : route.page === "missing" ? undefined : "blog";
}

// Live tuning controls, switched on in lib/dials.ts (see DevDials.tsx).
const DevDials =
  DIALS ? dynamic(() => import("./DevDials"), { ssr: false }) : null;

// The holiday page (app/holidays) stands on its own, without the site around it.
export function Shell({ children }: { children: ReactNode }) {
  return usePathname() === "/holidays" ? children : <SiteShell>{children}</SiteShell>;
}

// Everything every page shares, from the root layout: it stays mounted between
// pages, so the sky, logo, menu and sound setting carry over and only <main>
// changes (see lib/route.ts for the fade between pages).
function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const missing = useMissing();
  const route: Route = pathname === missing ? { page: "missing" } : parseRoute(pathname);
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

  // The logo is full size only at the top of the home page and the blog's list,
  // or on the way there (it sets
  // off with the click, not once the page is up), and not while the page is on
  // its way somewhere else: leaving the home page, or gliding down it to an
  // anchor (Launches).
  const headingPath = useHeading();
  const heading = headingPath ?? pathname;
  const headingHome = !heading.includes("#") && parseRoute(heading).page === "home";
  // The clouds sit higher on a post; they move as soon as a page change heads
  // there (or away), sliding into place as part of it. On the blog's list and
  // the about page they sit higher still, under a strip of color. The 404 page
  // is up above them.
  const headingPage = heading.split("#")[0];
  const headingTo = headingPage === missing ? "missing" : parseRoute(headingPage).page;
  const sky = headingTo === "missing" ? "above" : headingTo === "post" ? "lifted" : headingTo === "blog" || headingTo === "about" ? "waves" : undefined;
  const landed = heading.split("#")[0] === pathname;
  const firstLift = useRef(true);
  useLayoutEffect(() => {
    if (sky) document.documentElement.dataset.sky = sky;
    else delete document.documentElement.dataset.sky;
    // In place on first load; a glide on every change after that.
    syncSky(firstLift.current ? "place" : "move", landed);
    firstLift.current = false;
  }, [sky, landed]);
  // On phones the page behind everything is blue at the top and the footer, and
  // white in between (html[data-on-white] in styles.css).
  useEffect(() => {
    const root = document.documentElement;
    const footer = document.querySelector(".site-footer");
    const update = () => {
      const vh = window.innerHeight;
      root.toggleAttribute("data-on-white", window.scrollY > vh && !!footer && footer.getBoundingClientRect().top > vh);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const [section, setSection] = useState<Section>("hero");
  const logoRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (isIntroPending()) return playIntro();
  }, []);

  // On the home page, the section crossing the middle of the viewport is the
  // current one. Read before paint, so coming back to the home page doesn't
  // show the section it was on last time for a frame.
  useLayoutEffect(() => {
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
      <BottomBlur waits={headingTo === "blog"} />
      <Logo logoRef={logoRef} compact={!headingHome && headingTo !== "blog"} home={headingHome} />
      <Sidebar active={menuSection(headingPath, home ? section : undefined, route)} />
      <Socials />
      <SoundToggle />
      <main className={home ? undefined : "page"}>{children}</main>
      <Footer />
      {RISO_PANEL && <RisoPanel />}
      <Cursor />
      {DevDials && <DevDials />}
    </>
  );
}
