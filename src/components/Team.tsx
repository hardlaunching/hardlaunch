"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { roleColor, type Teammate } from "../data/team";
import { pop } from "../lib/intro";
import { RowOutline, useRowOutline } from "../lib/rowOutline";
import { playRowHover } from "../lib/sfx";
import { HalftonePhoto } from "./HalftonePhoto";

// The about page's team: everyone's photo on the right, and on the left a
// folder about whoever is chosen. Pointing at a photo chooses it (a tap on
// phones, focus from the keyboard), and it stays chosen after the cursor
// leaves. Until they're chosen, people are printed in halftone, each in their own color. The
// launches directory's ring of dots (lib/rowOutline.tsx) circles the chosen one
// and springs from photo to photo.

// The first time the folder is scrolled to, it pops in the way the page's stickers
// do (about-stick in views/pages.css): quick, with one small overshoot. The photos
// have no entrance: they're in place from the start.
const POP = {
  duration: 420, // ms, as the stickers'
  line: 36, // how far up the screen the folder's top edge gets first, in % of its height
  phoneLine: 8, // the same on phones, where it fills the screen, so waiting longer leaves a blank one
};

// Every version of one part of the folder, laid over each other, with the chosen
// person's showing: when someone else is chosen the old one fades out as the new
// one fades in (.team-layer in views/pages.css), and a quick run over the photos
// turns the fades around midway instead of restarting them. People whose words
// are the same share one, so words that don't change stay perfectly still.
function layers(
  team: Teammate[],
  person: Teammate,
  part: (of: Teammate) => string,
  draw: (of: Teammate, on: "" | undefined) => ReactNode,
) {
  const versions = new Map<string, Teammate>();
  for (const one of team) if (!versions.has(part(one))) versions.set(part(one), one);
  return [...versions].map(([words, one]) => (
    <Fragment key={words}>{draw(one, words === part(person) ? "" : undefined)}</Fragment>
  ));
}

function Folder({ team, person, ref }: { team: Teammate[]; person: Teammate; ref: Ref<HTMLDivElement> }) {
  return (
    <div className="team-folder" ref={ref} aria-live="polite">
      <img className="team-folder-art" src="/assets/frames/team.webp" alt="" draggable={false} />
      <div className="team-swatch" style={{ background: person.pastel }} />
      {layers(team, person, (of) => of.id, (of, on) => (
        <div className="team-avatar team-layer" data-on={on}>
          {of.avatar && <img src={of.avatar} alt="" draggable={false} />}
        </div>
      ))}
      {layers(team, person, (of) => of.id, (of, on) => (
        <div className="team-name team-layer" data-on={on}>
          <h2>{of.name}</h2>
          <span className="team-pills">
            {of.roles.map((role) => (
              <span key={role} className="tag" style={{ "--role": roleColor(role) } as CSSProperties}>
                {role}
              </span>
            ))}
          </span>
        </div>
      ))}
      {layers(team, person, (of) => of.bio, (of, on) => (
        <p className="team-bio team-layer" data-on={on}>
          {of.bio}
        </p>
      ))}
      <span className="team-likes-label" aria-hidden="true">
        Likes:
      </span>
      {layers(team, person, (of) => of.likes.join("\n"), (of, on) => (
        <ul className="team-likes team-layer" data-on={on} aria-label="Likes">
          {of.likes.map((like) => (
            <li key={like}>{like}</li>
          ))}
        </ul>
      ))}
    </div>
  );
}

export function Team({ team }: { team: Teammate[] }) {
  const [chosen, setChosen] = useState(0);
  const choose = (i: number, sound = false) => {
    if (i === chosen) return;
    setChosen(i);
    if (sound) playRowHover();
  };
  const folder = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const { outline, trackPointer, moveTo, followHovered, hide } = useRowOutline({ across: true });
  const ring = useRef({ moveTo, followHovered, hide });
  const visible = useRef(false);

  const card = (i: number) => grid.current?.querySelectorAll<HTMLElement>(".team-card")[i];
  const current = useRef(chosen);
  useEffect(() => {
    current.current = chosen;
    const el = card(chosen);
    if (el && visible.current) ring.current.moveTo(el);
  }, [chosen]);

  // The folder is hidden until it's reached (.team [data-waiting] in
  // views/pages.css), then popped in, once.
  useLayoutEffect(() => {
    const el = folder.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let popping: Animation | undefined;
    // What's on the first screen already doesn't wait for a scroll.
    const first = el.getBoundingClientRect().top + window.scrollY < window.innerHeight;
    const reached = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        reached.disconnect();
        delete el.dataset.waiting;
        const spring = getComputedStyle(el).getPropertyValue("--ease-spring").trim() || undefined;
        popping = pop(el, 0, 0.94, POP.duration, spring, false);
      },
      { rootMargin: first ? "0px" : `0px 0px -${matchMedia("(max-width: 899px)").matches ? POP.phoneLine : POP.line}% 0px` },
    );
    el.dataset.waiting = "";
    reached.observe(el);
    return () => {
      reached.disconnect();
      popping?.cancel();
    };
  }, []);

  // The ring only runs while the photos are on screen, and keeps to its card
  // when the page changes size.
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const { moveTo, followHovered, hide } = ring.current;
    const seen = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
      const at = card(current.current);
      if (!visible.current) hide();
      else if (at) moveTo(at);
    });
    const sized = new ResizeObserver(followHovered);
    seen.observe(el);
    sized.observe(el);
    return () => {
      seen.disconnect();
      sized.disconnect();
    };
  }, []);

  return (
    <section className="page-body team" aria-label="The team">
      <Folder team={team} person={team[chosen]} ref={folder} />
      <div className="team-grid" ref={grid} onPointerMove={trackPointer}>
        {team.map(({ id, name, roles, tint, photo }, i) => (
          <button
            key={id}
            type="button"
            className="team-card"
            aria-pressed={i === chosen}
            aria-label={`${name}, ${roles.join(", ")}`}
            style={{ "--tint": tint } as CSSProperties}
            onPointerEnter={(e) => e.pointerType === "mouse" && choose(i, true)}
            onFocus={() => choose(i)}
            onClick={() => choose(i)}
          >
            <span className="team-photo">
              {photo && (
                <>
                  <HalftonePhoto className="team-print" src={photo.src} shape={photo.shape} />
                  <img className="team-full" src={photo.src} alt="" draggable={false} />
                </>
              )}
            </span>
            <span className="team-roles">
              {roles.map((role, r) => (
                <Fragment key={role}>
                  <span style={{ "--role": roleColor(role) } as CSSProperties}>
                    {role}
                    {r < roles.length - 1 && ","}
                  </span>{" "}
                </Fragment>
              ))}
            </span>
          </button>
        ))}
        <RowOutline outline={outline} as="div" className="team-outline" />
      </div>
    </section>
  );
}
