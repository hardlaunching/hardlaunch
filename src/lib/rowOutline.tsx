import { useEffect, useRef, type PointerEvent, type Ref, type RefObject } from "react";
import { playRowHover, playRowHoverOff } from "./sfx";

// The dotted outline that follows the hovered row in a list: the launches
// directory (Launches.tsx) and the blog (pages/Blog.tsx). Put <RowOutline />
// last in the list (a positioned <ul className="launch-list">), give the list
// trackPointer and leaveList, and each row enterRow on pointer enter. Its look
// is .launch-outline in styles.css.
//
// The about page's team photos (Team.tsx) use it too. They're a grid, so there
// it springs sideways as well (`across`), and it's moved with moveTo.

// How the hovered row's outline moves between rows. Its top and bottom edges
// are two springs (and across a grid, its left and right edges two more). The edge facing the way the cursor is going is stiffer, so it
// gets there first and the outline stretches, then the other edge catches up.
const OUTLINE = {
  lead: 520, // stiffness of the leading edge; higher gets there faster
  trail: 150, // stiffness of the trailing edge; lower stretches longer
  leadDamping: 0.72, // below 1 overshoots a little before settling, 1 doesn't
  trailDamping: 0.9,
  // The cursor's speed is handed to the leading edge, so a fast flick stretches
  // further than a slow move. `kick` is the share of that speed it gets, and
  // `maxKick` the most it can get, in px per second.
  kick: 0.45,
  maxKick: 2600,
  minSize: 12, // px; the edges never get closer than this
};

// How fast dots grow in or shrink away as the outline grows and shrinks;
// higher keeps up more closely.
const DOT_RATE = 16;

type Edge = { at: number; speed: number; goal: number };
// One way the outline moves: its top and bottom edges, or its left and right.
// `direction` is 1 while heading down or right, -1 heading up or left.
type Axis = { start: Edge; end: Edge; direction: number };

const still = (): Axis => ({
  start: { at: 0, speed: 0, goal: 0 },
  end: { at: 0, speed: 0, goal: 0 },
  direction: 0,
});

type OutlineProps = {
  outline: RefObject<HTMLElement | null>;
  as?: "li" | "div"; // li in a list, div anywhere else
  className?: string;
};

export function RowOutline({ outline, as: Tag = "li", className = "" }: OutlineProps) {
  return (
    <Tag
      className={`launch-outline ${className}`.trim()}
      ref={outline as Ref<HTMLLIElement & HTMLDivElement>}
      aria-hidden="true"
    >
      <svg>
        <rect />
        <path />
      </svg>
    </Tag>
  );
}

export function useRowOutline({ across = false } = {}) {
  const outline = useRef<HTMLElement>(null);
  const hovered = useRef<HTMLElement | null>(null);

  // One dotted outline for the whole list. It fades in around the first row the
  // mouse reaches, springs to each row after that, and fades out when the mouse
  // leaves the list.
  const motion = useRef({
    x: still(), // only used when it moves across
    y: still(),
    springing: false, // the edges are still springing toward their goals
    raf: 0,
    last: 0,
    // The cursor's speed each way, in px per second, and when it was measured.
    pointer: { x: 0, y: 0, t: 0, speedX: 0, speedY: 0 },
    // How many dots are around the outline. Between whole numbers the last dot
    // is only partly grown, so dots are added and taken away a little at a time
    // as the outline grows and shrinks instead of all at once.
    count: 0,
    // How far the dots have marched clockwise, in dots.
    march: 0,
  });

  const axes = () => (across ? [motion.current.x, motion.current.y] : [motion.current.y]);

  // The dots are drawn each frame. Their size, spacing, corner rounding and
  // speed are set in styles.css on the (undrawn) rect.
  const dotStyle = () => {
    const rect = outline.current?.querySelector("rect");
    if (!rect) return null;
    const style = getComputedStyle(rect);
    return {
      size: parseFloat(style.strokeWidth) || 0,
      gap: parseFloat(style.strokeDasharray.split(/[\s,]+/).pop() ?? "") || 0,
      radius: parseFloat(style.rx) || 0,
      step: parseFloat(style.animationDuration) * (style.animationDuration.endsWith("ms") ? 1 : 1000) || 600,
    };
  };
  const dots = useRef<ReturnType<typeof dotStyle>>(null);

  // The outline's rounded rectangle: how far around it is, and the point a given
  // distance around it, starting at the top-left corner and going clockwise.
  const shape = () => {
    const el = outline.current;
    const style = dots.current;
    const { x, y } = motion.current;
    if (!el || !style) return null;
    const inset = style.size / 2;
    const w = Math.max((across ? x.end.at - x.start.at : el.offsetWidth) - style.size, 0);
    const h = Math.max(y.end.at - y.start.at - style.size, 0);
    const r = Math.min(style.radius, w / 2, h / 2);
    const wide = w - 2 * r;
    const down = h - 2 * r;
    const corner = (Math.PI / 2) * r;
    const around = 2 * wide + 2 * down + 4 * corner;
    // Each side, then the corner after it: where it starts, which way it runs,
    // and the center the corner turns around.
    const sides = [
      { x: inset + r, y: inset, dx: 1, dy: 0, cx: inset + w - r, cy: inset + r, len: wide, turn: -Math.PI / 2 },
      { x: inset + w, y: inset + r, dx: 0, dy: 1, cx: inset + w - r, cy: inset + h - r, len: down, turn: 0 },
      { x: inset + w - r, y: inset + h, dx: -1, dy: 0, cx: inset + r, cy: inset + h - r, len: wide, turn: Math.PI / 2 },
      { x: inset, y: inset + h - r, dx: 0, dy: -1, cx: inset + r, cy: inset + r, len: down, turn: Math.PI },
    ];
    const at = (distance: number): [number, number] => {
      let d = ((distance % around) + around) % around;
      for (const side of sides) {
        if (d <= side.len) return [side.x + side.dx * d, side.y + side.dy * d];
        d -= side.len;
        if (d <= corner) {
          const angle = side.turn + (r > 0 ? d / r : 0);
          return [side.cx + r * Math.cos(angle), side.cy + r * Math.sin(angle)];
        }
        d -= corner;
      }
      return [sides[0].x, sides[0].y];
    };
    return { around, at };
  };

  const draw = () => {
    const el = outline.current;
    const { x: sideways, y: upright, count, march } = motion.current;
    if (!el) return;
    el.style.setProperty("--y", `${upright.start.at.toFixed(2)}px`);
    el.style.setProperty("--h", `${(upright.end.at - upright.start.at).toFixed(2)}px`);
    if (across) {
      el.style.setProperty("--x", `${sideways.start.at.toFixed(2)}px`);
      el.style.setProperty("--w", `${(sideways.end.at - sideways.start.at).toFixed(2)}px`);
    }
    const path = el.querySelector("path");
    const geometry = shape();
    const style = dots.current;
    if (!path || !geometry || !style || !(count > 0)) return;
    const spacing = geometry.around / count;
    const whole = Math.floor(count);
    const parts: string[] = [];
    for (let i = 0; i <= whole; i++) {
      const radius = (style.size / 2) * (i < whole ? 1 : count - whole);
      if (radius < 0.01) continue;
      const [x, y] = geometry.at((i + march) * spacing);
      parts.push(
        `M${(x - radius).toFixed(2)} ${y.toFixed(2)}a${radius.toFixed(2)} ${radius.toFixed(2)} 0 1 0 ${(radius * 2).toFixed(2)} 0a${radius.toFixed(2)} ${radius.toFixed(2)} 0 1 0 ${(-radius * 2).toFixed(2)} 0`,
      );
    }
    path.setAttribute("d", parts.join(""));
  };

  // A whole number of dots fits around the outline once it settles, so the
  // ring has no seam.
  const dotsWanted = () => {
    const geometry = shape();
    const gap = dots.current?.gap ?? 0;
    if (!geometry || !(gap > 0)) return 0;
    return Math.max(1, Math.round(geometry.around / gap));
  };

  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Puts every edge where it's going.
  const settle = () => {
    for (const { start, end } of axes()) {
      for (const edge of [start, end]) {
        edge.at = edge.goal;
        edge.speed = 0;
      }
    }
  };

  const tick = (now: number) => {
    const m = motion.current;
    const el = outline.current;
    const elapsed = Math.min((now - m.last) / 1000, 0.05);
    m.last = now;
    // Small fixed steps keep the springs stable when a frame runs long.
    let remaining = m.springing ? elapsed : 0;
    while (remaining > 0) {
      const dt = Math.min(remaining, 1 / 240);
      remaining -= dt;
      for (const axis of axes()) {
        const { start, end, direction } = axis;
        for (const edge of [start, end]) {
          const leading = edge === (direction > 0 ? end : start);
          const stiffness = leading ? OUTLINE.lead : OUTLINE.trail;
          const damping = 2 * Math.sqrt(stiffness) * (leading ? OUTLINE.leadDamping : OUTLINE.trailDamping);
          edge.speed += (stiffness * (edge.goal - edge.at) - damping * edge.speed) * dt;
          edge.at += edge.speed * dt;
        }
        // The edges can't cross or pinch shut.
        if (end.at - start.at < OUTLINE.minSize) {
          if (direction > 0) start.at = end.at - OUTLINE.minSize;
          else end.at = start.at + OUTLINE.minSize;
        }
      }
    }
    if (m.springing) {
      const settled = axes()
        .flatMap(({ start, end }) => [start, end])
        .every((edge) => Math.abs(edge.goal - edge.at) < 0.1 && Math.abs(edge.speed) < 2);
      if (settled) {
        settle();
        m.springing = false;
      }
    }

    // Dots grow in or shrink away toward the number that fits.
    const wanted = dotsWanted();
    if (reducedMotion() || !(m.count > 0)) m.count = wanted;
    else m.count += (wanted - m.count) * (1 - Math.exp(-elapsed * DOT_RATE));
    if (Math.abs(wanted - m.count) < 0.002) m.count = wanted;

    const active = !!el && "active" in el.dataset;
    if (active && !reducedMotion()) m.march += (elapsed * 1000) / (dots.current?.step ?? 600);
    // With a whole number of dots the ring looks the same one dot further on,
    // so the count can be kept small. Never mid-change: that would move the
    // partly grown dot.
    if (m.count === wanted && m.march >= 1) m.march %= 1;

    draw();
    m.raf = active || m.springing || m.count !== wanted ? requestAnimationFrame(tick) : 0;
  };

  const run = () => {
    const m = motion.current;
    if (m.raf) return;
    m.last = performance.now();
    m.raf = requestAnimationFrame(tick);
  };

  const trackPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const { pointer } = motion.current;
    const now = performance.now();
    const dt = (now - pointer.t) / 1000;
    // Averaged with the last reading, so one jittery event doesn't decide it.
    const steady = dt > 0 && dt < 0.1;
    pointer.speedX = steady ? (pointer.speedX + (e.clientX - pointer.x) / dt) / 2 : 0;
    pointer.speedY = steady ? (pointer.speedY + (e.clientY - pointer.y) / dt) / 2 : 0;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.t = now;
  };

  // Where the outline's edges go to wrap `row`. Its padding is how far outside
  // the row it sits.
  const aim = (row: HTMLElement) => {
    const el = outline.current;
    const reach = el ? parseFloat(getComputedStyle(el).paddingTop) || 0 : 0;
    const top = row.offsetTop - reach;
    const left = row.offsetLeft - reach;
    return {
      x: { start: left, end: left + row.offsetWidth + 2 * reach },
      y: { start: top, end: top + row.offsetHeight + 2 * reach },
    };
  };

  // Springs the outline to `row`, or puts it straight there if it isn't showing.
  const moveTo = (row: HTMLElement) => {
    const el = outline.current;
    if (!el) return;
    const m = motion.current;
    // The outline wraps the whole row, image strip included when it's open.
    hovered.current = row;
    const goals = aim(row);
    const arriving = !("active" in el.dataset);
    for (const key of ["x", "y"] as const) {
      const axis = m[key];
      axis.direction = Math.sign(goals[key].start - axis.start.goal) || axis.direction;
      axis.start.goal = goals[key].start;
      axis.end.goal = goals[key].end;
    }
    dots.current = dotStyle();
    if (arriving || reducedMotion()) {
      // Arriving from outside the list: jump to the row rather than slide from the last one.
      settle();
      m.springing = false;
      m.count = dotsWanted();
      draw();
    } else {
      // A cursor that has paused isn't moving, whatever its last reading said.
      const moving = performance.now() - m.pointer.t < 80;
      for (const axis of axes()) {
        const speed = moving ? (axis === m.x ? m.pointer.speedX : m.pointer.speedY) : 0;
        const kick = Math.max(-OUTLINE.maxKick, Math.min(OUTLINE.maxKick, speed * OUTLINE.kick));
        const lead = axis.direction > 0 ? axis.end : axis.start;
        // Only toward somewhere it still has to go.
        if (Math.sign(kick) === axis.direction && Math.abs(lead.goal - lead.at) > 1) lead.speed += kick;
      }
      m.springing = true;
    }
    el.dataset.active = "";
    run();
  };

  const hide = () => {
    hovered.current = null;
    delete outline.current?.dataset.active;
  };

  const enterRow = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || !outline.current) return;
    moveTo(e.currentTarget);
    playRowHover();
  };

  // While a strip opens or closes, the hovered row's outline grows and shrinks
  // with it, and follows it if a row above it changes height.
  const followHovered = () => {
    const row = hovered.current;
    const el = outline.current;
    if (!row || !el || !("active" in el.dataset)) return;
    const m = motion.current;
    const goals = aim(row);
    let changed = false;
    for (const axis of axes()) {
      const { start, end } = axis === m.x ? goals.x : goals.y;
      if (start === axis.start.goal && end === axis.end.goal) continue;
      changed = true;
      axis.start.goal = start;
      axis.end.goal = end;
    }
    if (!changed) return;
    dots.current = dotStyle();
    if (!m.springing) settle();
    run();
  };

  const leaveList = (e: PointerEvent) => {
    const el = outline.current;
    if (e.pointerType !== "mouse" || !el || !("active" in el.dataset)) return;
    hide();
    playRowHoverOff();
  };

  useEffect(() => {
    const m = motion.current;
    return () => {
      cancelAnimationFrame(m.raf);
      m.raf = 0;
    };
  }, []);

  return { outline, trackPointer, enterRow, leaveList, followHovered, moveTo, hide };
}
