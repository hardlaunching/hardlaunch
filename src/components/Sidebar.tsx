"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent, type PointerEvent } from "react";

export type Section = "hero" | "launches" | "blog" | "about";
import { onLinkClick } from "../lib/route";

type Item = { icon: string; label: string; ariaLabel: string; href?: string; section?: Section };

const ITEMS: Item[] = [
  { icon: "launches", label: "Launches", ariaLabel: "Launches", href: "/#launches", section: "launches" },
  { icon: "news", label: "Blog", ariaLabel: "Blog", href: "/blog", section: "blog" },
  { icon: "about", label: "About", ariaLabel: "About", href: "/about", section: "about" },
];

export function Sidebar({ active }: { active?: Section }) {
  // The row being hovered (or keyboard-focused), if any.
  const [hovered, setHovered] = useState<number | null>(null);
  // Each label's width, for sizing the pill to it.
  const [widths, setWidths] = useState<number[]>([]);
  const navRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const measure = () =>
      setWidths(
        [...(navRef.current?.querySelectorAll<HTMLElement>(".nav-label") ?? [])].map((label) => label.offsetWidth),
      );
    measure();
    // The labels change width once the web font arrives.
    document.fonts?.ready.then(measure);
  }, []);

  // The item just clicked counts as current straight away, until the page
  // catches up: a page change (or, on the home page, the glide down to
  // Launches) takes a moment to say where it is, and the pill shouldn't slide
  // back to the old item in the meantime. Let go of as soon as `active` moves
  // at all, or after a while if the page change never happens.
  const [clicked, setClicked] = useState<Section | null>(null);
  useEffect(() => {
    if (!clicked) return;
    const timer = window.setTimeout(() => setClicked(null), 3000);
    return () => window.clearTimeout(timer);
  }, [clicked]);
  const [lastActive, setLastActive] = useState(active);
  if (lastActive !== active) {
    setLastActive(active);
    setClicked(null);
  }
  const select = (e: MouseEvent<HTMLAnchorElement>, section?: Section) => {
    onLinkClick(e);
    if (e.defaultPrevented && section) setClicked(section);
  };

  // One pill for the whole menu, so it can slide from item to item. It rests on
  // the current section and follows the pointer while the menu is hovered.
  const current = ITEMS.findIndex((item) => item.section === (clicked ?? active));
  const index = hovered ?? current;
  const visible = index >= 0;

  // Slide between rows only when the pill was already showing; otherwise it
  // grows in where it is.
  const wasVisible = useRef(false);
  const lastIndex = useRef(Math.max(index, 0));
  const moving = visible && wasVisible.current;
  useEffect(() => {
    wasVisible.current = visible;
    if (visible) lastIndex.current = index;
  });
  // While fading out, stay on the row it was on.
  const row = visible ? index : lastIndex.current;

  // Whether `hovered` came from keyboard focus rather than the pointer. Only
  // then does losing focus let go of it: a click leaves its link focused, so
  // pressing the next item blurs the last one, and that mustn't drop the
  // pointer's hover and flash the pill back to the old item mid-click.
  const byFocus = useRef(false);
  const hide = () => {
    byFocus.current = false;
    setHovered(null);
  };

  return (
    <nav
      ref={navRef}
      className="sidebar"
      aria-label="Main"
      data-hovering={hovered !== null}
      onPointerLeave={hide}
    >
      <span
        className="nav-pill"
        aria-hidden="true"
        data-visible={visible}
        data-moving={moving}
        style={{
          width: `calc(8.4rem + ${widths[row] ?? 0}px)`,
          transform: `translateY(calc(${row} * var(--nav-row)))`,
        }}
      />
      {ITEMS.map((item, index) => {
        const shared = {
          className: "nav-item",
          "aria-label": item.ariaLabel,
          "data-shown": visible && row === index,
          onPointerEnter: (e: PointerEvent<HTMLElement>) => {
            if (e.pointerType !== "mouse") return;
            byFocus.current = false;
            setHovered(index);
          },
          onFocus: (e: FocusEvent<HTMLElement>) => {
            if (!e.currentTarget.matches(":focus-visible")) return;
            byFocus.current = true;
            setHovered(index);
          },
          onBlur: () => {
            if (byFocus.current) hide();
          },
        };
        const content = (
          <>
            <span className="nav-icons" aria-hidden="true">
              <img className={`nav-icon nav-icon-${item.icon}`} src={`/assets/hero/nav-${item.icon}.webp`} alt="" />
            </span>
            <span className="nav-label" aria-hidden="true">{item.label}</span>
          </>
        );
        return item.href ? (
          <a key={item.icon} {...shared} href={item.href} onClick={(e) => select(e, item.section)} aria-current={(clicked ?? active) === item.section ? "true" : undefined}>
            {content}
          </a>
        ) : (
          <span key={item.icon} {...shared} role="link" aria-disabled="true">
            {content}
          </span>
        );
      })}
    </nav>
  );
}
