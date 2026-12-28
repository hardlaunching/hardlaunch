"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type Ref, type RefObject } from "react";
import { PortableText } from "next-sanity";
import type { POSTS_QUERY_RESULT, POST_QUERY_RESULT } from "../../sanity.types";
import { ALL_COLORS, CATEGORY_COLORS, dayOf } from "../data/pages";
import { cancelCoverMorph, coverMorphPath, landCoverMorph, pageRect, startCoverMorph } from "../lib/coverMorph";
import { onLinkClick, useHeading } from "../lib/route";
import { onHoverOffSfx, onHoverSfx } from "../lib/sfx";
import { PageHeader } from "./PageHeader";
import { CoverFrame, type Cover } from "../components/CoverFrame";

const FILTERS = ["All", "Essay", "Case study", "Playbook", "News"] as const;
type Filter = (typeof FILTERS)[number];

const LABELS: Record<Filter, string> = {
  All: "All",
  Essay: "Essays",
  "Case study": "Case studies",
  Playbook: "Playbooks",
  News: "News",
};

// Picking a filter pops its pill out of the row on the right and into the
// plate, while the one it replaces pops out of the plate and back into the
// row. Nothing travels across: each pill shrinks away where it was and grows
// in where it lands, on the site's spring. React draws the pills in their new
// places straight away, so the ones leaving are copies left where the old ones
// were (measured just before the change). The pills staying in the row slide
// over to close up, and the plate stretches or shrinks to fit its new pill.
const POP_OUT = 180;
const POP_IN = 560;
const POP_DELAY = 90; // the new pills grow in just as the old ones vanish
const PLATE_FIT = 320; // the plate's resize: done before the pill has grown in

type Ghost = { node: HTMLElement; rect: DOMRect; opacity: string };

function usePillMoves(filter: Filter, setFilter: (name: Filter) => void) {
  const bar = useRef<HTMLDivElement>(null);
  const before = useRef<{
    pills: Map<string, DOMRect>;
    plate: number;
    focused: boolean;
    ghosts: Ghost[];
    leaving: string[];
  } | null>(null);

  const choose = (name: Filter) => {
    if (name === filter || !bar.current) return;
    const pills = new Map<string, DOMRect>();
    const ghosts: Ghost[] = [];
    // Not the copies still popping out from a click a moment ago.
    bar.current.querySelectorAll<HTMLElement>(".blog-filter:not([aria-hidden])").forEach((el) => {
      const key = el.dataset.name ?? "";
      const rect = el.getBoundingClientRect();
      pills.set(key, rect);
      // The two pills changing places leave a copy behind to pop out.
      if (key === name || key === filter) {
        ghosts.push({ node: el.cloneNode(true) as HTMLElement, rect, opacity: getComputedStyle(el).opacity });
      }
    });
    const plate = bar.current.querySelector<HTMLElement>(".blog-plate")?.offsetWidth ?? 0;
    const focused = !!document.activeElement?.closest(".blog-filters");
    before.current = { pills, plate, focused, ghosts, leaving: [name, filter] };
    setFilter(name);
  };

  useLayoutEffect(() => {
    const was = before.current;
    const el = bar.current;
    before.current = null;
    if (!was || !el) return;
    // The chosen pill was redrawn in the plate, so keyboard focus goes with it.
    if (was.focused) el.querySelector<HTMLElement>(".blog-plate .blog-filter")?.focus({ preventScroll: true });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const spring = getComputedStyle(document.documentElement).getPropertyValue("--ease-spring").trim() || "ease-out";

    // Out: the copies, where the pills were, shrink and fade away.
    const origin = el.getBoundingClientRect();
    for (const { node, rect, opacity } of was.ghosts) {
      node.removeAttribute("aria-pressed");
      node.setAttribute("aria-hidden", "true");
      node.tabIndex = -1;
      Object.assign(node.style, {
        position: "absolute",
        left: `${rect.left - origin.left}px`,
        top: `${rect.top - origin.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        margin: "0",
        pointerEvents: "none",
        zIndex: "2",
      });
      el.appendChild(node);
      node
        .animate(
          [
            { transform: "scale(1)", opacity },
            { transform: "scale(0.5)", opacity: "0" },
          ],
          { duration: POP_OUT, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" },
        )
        .finished.then(() => node.remove(), () => node.remove());
    }

    el.querySelectorAll<HTMLElement>(".blog-filter:not([aria-hidden])").forEach((pill) => {
      const key = pill.dataset.name ?? "";
      if (was.leaving.includes(key)) {
        // In: grown from nothing where it lands, a little past full size and back.
        pill.animate(
          [
            { transform: "scale(0.3)", opacity: 0 },
            { transform: "scale(1)", opacity: getComputedStyle(pill).opacity },
          ],
          { duration: POP_IN, delay: POP_DELAY, easing: spring, fill: "backwards" },
        );
        return;
      }
      // The rest of the row closes up around the change.
      const from = was.pills.get(key);
      if (!from) return;
      const dx = from.left - pill.getBoundingClientRect().left;
      if (Math.abs(dx) < 0.5) return;
      pill.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 480, easing: spring });
    });

    // The plate fits itself to the new pill quickly and without bouncing, so
    // it's already the right size by the time the pill has grown into it.
    const plate = el.querySelector<HTMLElement>(".blog-plate");
    if (plate && was.plate && plate.offsetWidth !== was.plate) {
      plate.animate([{ width: `${was.plate}px` }, { width: `${plate.offsetWidth}px` }], {
        duration: PLATE_FIT,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
    }
  }, [filter]);

  return { bar, choose };
}

// Where a post's framed image will sit on its page, before the post has
// loaded, so the image flying in from the index (lib/coverMorph.ts) can set
// off at once. Its column is fixed; only the title's lines move it down. So a
// hidden copy of a post's header, with this title, is laid out with the page's
// own styles at the top of the page, and its image's place is read off.
function predictPostCover(title: string) {
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  Object.assign(probe.style, {
    position: "absolute",
    left: "0",
    top: "0",
    width: "100%",
    visibility: "hidden",
    pointerEvents: "none",
  });
  probe.innerHTML =
    '<header class="page-header" data-narrow><div class="page-header-content">' +
    '<p class="page-kicker">Blog</p><h2 class="page-title"></h2>' +
    '<p class="media-plate post-meta"><span class="post-details"><span>0</span></span>' +
    '<span class="tag post-tag">0</span></p>' +
    '<figure class="post-cover"></figure></div></header>';
  probe.querySelector("h2")!.textContent = title;
  document.body.appendChild(probe);
  const rect = pageRect(probe.querySelector("figure")!);
  probe.remove();
  return rect.width > 0 ? rect : null;
}

// A post as its page hands it over, its cover image made ready for a CoverFrame
// (sanity/postCover.ts).
type WithCover<Post> = Omit<Post, "cover"> & { cover: Cover | null };

type IndexPost = WithCover<POSTS_QUERY_RESULT[number]>;

type OpenPost = (e: MouseEvent<HTMLAnchorElement>, post: IndexPost, cover: HTMLElement | null) => void;

// A post's framed picture, with its category pill inside at the bottom right.
function PostPicture({ post, lazy, ref }: { post: IndexPost; lazy?: boolean; ref: Ref<HTMLElement> }) {
  const picture = coverFor(post);
  const colors = post.category ? CATEGORY_COLORS[post.category] : null;
  return (
    <CoverFrame ref={ref} covers={[picture]} active={picture} thin lazy={lazy}>
      {post.category && colors ? (
        <span className="tag blog-tag" style={{ "--pill": colors.pill, "--pill-fg": colors.ink } as CSSProperties}>
          {LABELS[post.category]}
        </span>
      ) : null}
    </CoverFrame>
  );
}

// Title, description, then reading time and day. The title turns blue while
// the post is hovered.
function PostText({ post }: { post: IndexPost }) {
  return (
    <div className="blog-text">
      <h2 className="blog-title">{post.title}</h2>
      {post.dek ? <p className="blog-dek">{post.dek}</p> : null}
      <p className="blog-meta">
        {post.readingMinutes ? <span>{post.readingMinutes} min</span> : null}
        {post.publishedAt ? <span>{dayOf(post.publishedAt).replace(",", "")}</span> : null}
      </p>
    </div>
  );
}

// The post at the top of the blog, picked in the Studio: its text on the left,
// its picture on the right, the whole area a link.
function Spotlight({ post, onOpen }: { post: IndexPost; onOpen: OpenPost }) {
  const cover = useRef<HTMLElement>(null);
  return (
    <a
      className="blog-link blog-spotlight"
      href={`/blog/${post.slug}`}
      onClick={(e) => onOpen(e, post, cover.current)}
      onPointerEnter={onHoverSfx}
      onPointerLeave={onHoverOffSfx}
    >
      <PostText post={post} />
      <PostPicture post={post} ref={cover} />
    </a>
  );
}

function PostCard({ post, index, onOpen }: { post: IndexPost; index: number; onOpen: OpenPost }) {
  const cover = useRef<HTMLElement>(null);
  return (
    <li className="blog-card" style={{ "--i": index } as CSSProperties}>
      <a
        className="blog-link"
        href={`/blog/${post.slug}`}
        onClick={(e) => onOpen(e, post, cover.current)}
        onPointerEnter={onHoverSfx}
        onPointerLeave={onHoverOffSfx}
      >
        <PostPicture post={post} lazy ref={cover} />
        <PostText post={post} />
      </a>
    </li>
  );
}

// Keeps the filters in view: they start at the bottom of the first screen, then
// stick under the logo (.blog-filters) with the posts passing behind, on white
// from then on (data-stuck). Choosing one brings the page to where they stick,
// with the new posts right below: gliding down from the spotlight, or at once
// from further down the list, which has just changed anyway.
function useStickyFilters(bar: RefObject<HTMLDivElement | null>, filter: Filter) {
  const landing = useRef<HTMLDivElement>(null);
  const shown = useRef(filter);

  // Where the page's scroll is when they start to stick. Measured when the
  // first screen's size changes, not on every scroll, which would make the
  // browser lay the page out again each time.
  const stickAt = useRef(Infinity);

  useEffect(() => {
    const first = landing.current;
    if (!first) return;
    const update = () => bar.current?.toggleAttribute("data-stuck", window.scrollY >= stickAt.current - 1);
    const measure = () => {
      if (!bar.current) return;
      const end = first.getBoundingClientRect().bottom + window.scrollY;
      stickAt.current = Math.ceil(end - parseFloat(getComputedStyle(bar.current).top));
      update();
    };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(first);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      size.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, []);

  useEffect(() => {
    if (shown.current === filter) return;
    shown.current = filter;
    const top = stickAt.current;
    const jump = window.scrollY > top || matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top, behavior: jump ? "instant" : "smooth" });
  }, [filter]);

  return landing;
}

// First a screen of its own for the spotlight, under the full-size logo, with
// the filters along its bottom; then every post, newest first, three to a row
// on the launches directory's width. Posts come from Sanity, fetched by the
// server component in app/blog/page.tsx.
// `emptyLine` is all there is while there are no posts.
export function BlogIndex({ posts, spotlight, emptyLine }: { posts: IndexPost[]; spotlight?: IndexPost; emptyLine?: string }) {
  const [filter, setFilter] = useState<Filter>("All");
  const list = filter === "All" ? posts : posts.filter((post) => post.category === filter);
  const { bar, choose } = usePillMoves(filter, setFilter);
  const landing = useStickyFilters(bar, filter);

  // Opening a post: its image flies into place on the post page
  // (lib/coverMorph.ts). A click the browser handles itself (new tab and so on)
  // leaves it be.
  const open = (e: MouseEvent<HTMLAnchorElement>, post: IndexPost, cover: HTMLElement | null) => {
    const plain = !(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
    if (plain && post.slug && cover) {
      startCoverMorph(cover, `/blog/${post.slug}`, predictPostCover(post.title ?? ""));
    }
    onLinkClick(e);
  };

  // Heading anywhere but the post being flown to, or nowhere (the visit was
  // called off and this page stays): the flight is called off. Once the post
  // is on screen this page is gone, so this never cuts a landing short.
  const heading = useHeading();
  useEffect(() => {
    const flying = coverMorphPath();
    if (flying && heading?.split("#")[0] !== flying) cancelCoverMorph();
  }, [heading]);

  const pill = (name: Filter) => {
    const { pill, ink } = name === "All" ? ALL_COLORS : CATEGORY_COLORS[name];
    return (
      <button
        key={name}
        type="button"
        className="tag blog-filter"
        data-name={name}
        style={{ "--pill": pill, "--pill-fg": ink } as CSSProperties}
        aria-pressed={filter === name}
        onClick={() => choose(name)}
        onPointerEnter={onHoverSfx}
        onPointerLeave={onHoverOffSfx}
      >
        {LABELS[name]}
      </button>
    );
  };

  if (!posts.length) {
    return (
      <>
        <PageHeader />
        <section className="page-body blog">
          <div className="blog-landing" data-empty>
            <p className="blog-empty">{emptyLine}</p>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader />

      <section className="page-body blog">
        <div className="launches-table blog-table">
          <div className="blog-landing" ref={landing}>
            {spotlight ? <Spotlight post={spotlight} onOpen={open} /> : null}
          </div>

          {/* The filters. The chosen one sits in a white plate like the
              landing page's card labels (.media-plate), after a plain "Posts"
              label; the rest wait along the right. Picking one pops it into
              the plate and sends the last one back out (usePillMoves). */}
          <div className="blog-filters" ref={bar} role="group" aria-label="Filter posts">
            <div className="media-plate blog-plate">
              <span className="blog-plate-label">Posts</span>
              {pill(filter)}
            </div>
            <div className="blog-others">{FILTERS.filter((name) => name !== filter).map(pill)}</div>
          </div>

          {/* A new grid per filter, so its cards come in one after another
              (.blog-card). */}
          <ul key={filter} className="blog-grid">
            {list.map((post, i) => (
              <PostCard key={post._id} post={post} index={i} onOpen={open} />
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

// A Portable Text block's plain text, and the id its section heading gets, so
// the contents list (PostContents) can link to it.
type TextBlock = { _type?: string; style?: string; children?: { text?: string }[] };
const blockText = (block: TextBlock) => (block.children ?? []).map((child) => child.text ?? "").join("");
const sectionId = (text: string) =>
  `section-${text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;

// The body comes back as Portable Text. The site's post styles expect plain
// paragraphs and an h3 for each section, so that is all this renders. Each
// section heading carries an id for the contents list.
const BODY_COMPONENTS = {
  block: {
    normal: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
    h2: ({ children, value }: { children?: ReactNode; value: TextBlock }) => (
      <h3 id={sectionId(blockText(value))}>{children}</h3>
    ),
  },
  marks: {
    link: ({ children, value }: { children?: ReactNode; value?: { href?: string } }) => (
      <a href={value?.href} target="_blank" rel="noreferrer">
        {children}
      </a>
    ),
  },
};

// Placeholder images for posts without a cover image in Sanity yet. Picked by
// the month the post went up (so neighbouring posts differ), or by its slug if
// it has no date; either way each post keeps the same one from visit to visit.
const PLACEHOLDER_COVERS: Cover[] = [
  { src: "/assets/media/eigen.webp", caption: "Eigen launch film, 2026" },
  { src: "/assets/media/ghost.webp", caption: "Ghost launch film, 2026" },
  { src: "/assets/media/osmosis.webp", caption: "Osmosis launch film, 2026" },
  { src: "/assets/media/spur.webp", caption: "Spur launch film, 2026" },
  { src: "/assets/media/tomo.webp", caption: "Tomo launch site, 2026" },
  { src: "/assets/media/zine.webp", caption: "Ghost zine, 2026" },
];

function coverFor({ cover, slug, publishedAt }: { cover: Cover | null; slug: string | null; publishedAt: string | null }) {
  if (cover) return cover;
  const month = publishedAt ? Number(publishedAt.slice(5, 7)) : NaN;
  let pick = month;
  if (!Number.isFinite(pick)) {
    pick = 0;
    for (const char of slug ?? "") pick = (pick * 31 + char.charCodeAt(0)) >>> 0;
  }
  return PLACEHOLDER_COVERS[pick % PLACEHOLDER_COVERS.length];
}

// The post's own image, which an image flying in from the blog index lands on
// (lib/coverMorph.ts).
function PostCover({ cover, path }: { cover: Cover; path: string }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (ref.current) landCoverMorph(ref.current, path);
  }, [path]);
  return <CoverFrame ref={ref} covers={[cover]} active={cover} />;
}

// "Contents", to the right of a post: its sections, from the body's headings.
// It sticks as the post scrolls, marks the section being read (the last one
// whose heading has passed a third of the way down the screen) and glides to
// a section when one is picked. Hidden on phones, where there's no room
// beside the text.
function PostContents({ sections }: { sections: { id: string; text: string }[] }) {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    if (!sections.length) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight / 3;
      let reading: string | null = null;
      for (const { id } of sections) {
        const heading = document.getElementById(id);
        if (heading && heading.getBoundingClientRect().top <= line) reading = id;
      }
      setCurrent(reading);
    };
    const request = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, [sections]);

  if (!sections.length) return null;

  // In-page, without touching the address bar (which the site's router
  // watches for page changes).
  const go = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  return (
    <nav className="post-contents" aria-label="Contents">
      <div className="post-contents-inner">
        <p className="post-contents-label">Contents</p>
        <ol>
          {sections.map(({ id, text }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-current={current === id ? "location" : undefined}
                onClick={(e) => go(e, id)}
                onPointerEnter={onHoverSfx}
                onPointerLeave={onHoverOffSfx}
              >
                {text}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

export function BlogPost({ post }: { post: WithCover<NonNullable<POST_QUERY_RESULT>> }) {
  const category = post.category ?? "Essay";
  const next = post.next;
  const sections = ((post.body ?? []) as TextBlock[])
    .filter((block) => block._type === "block" && block.style === "h2")
    .map((block) => {
      const text = blockText(block);
      return { id: sectionId(text), text };
    });

  return (
    <>
      <PageHeader
        narrow
        kicker={
          <a href="/blog" onClick={onLinkClick}>
            Blog
          </a>
        }
        title={post.title ?? ""}
      >
        {/* Under the title and lined up with it: the day, reading time and
            author on a white plate like the blog's filters, so they read
            against the sky, with the post's category pill inset at its right. */}
        <p className="media-plate post-meta">
          <span className="post-details">
            {post.publishedAt ? <span>{dayOf(post.publishedAt)}</span> : null}
            {post.readingMinutes ? <span>{post.readingMinutes} min read</span> : null}
            {post.author ? <span>By {post.author}</span> : null}
          </span>
          <span
            className="tag post-tag"
            style={{ "--pill": CATEGORY_COLORS[category].pill, "--pill-fg": CATEGORY_COLORS[category].ink } as CSSProperties}
          >
            {category}
          </span>
        </p>

        {/* The post's image, in a soft gray frame with its caption pressed
            into the strip along the bottom. */}
        <PostCover cover={coverFor(post)} path={`/blog/${post.slug}`} />
      </PageHeader>

      {/* Beside the whole page, not just the text, so it's in view (in the
          middle of the screen) from the moment the post opens. */}
      <PostContents sections={sections} />

      <article className="page-body post">
        <div className="post-body">
          {post.body ? <PortableText value={post.body} components={BODY_COMPONENTS} /> : null}
        </div>

        {next ? (
          <a
            className="post-next"
            href={`/blog/${next.slug}`}
            onClick={onLinkClick}
            onPointerEnter={onHoverSfx}
            onPointerLeave={onHoverOffSfx}
          >
            <span className="post-next-label">Next post</span>
            <span className="post-next-title">{next.title}</span>
            <span className="post-next-arrow" aria-hidden="true">→</span>
          </a>
        ) : null}
      </article>
    </>
  );
}
