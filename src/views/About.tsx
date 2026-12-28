"use client";

import { useRef, useState, type CSSProperties, type RefObject } from "react";
import { RunningUnicorn } from "../components/RunningUnicorn";
import { SkySlot } from "../components/Sky";
import { Team } from "../components/Team";
import { ABOUT_PIECES, type Piece } from "../data/about";
import type { Teammate } from "../data/team";
import { useDrag } from "../lib/useDrag";
import { useDrift } from "../lib/useDrift";

const EDGE = 8; // px kept between a piece and the edge of the stage
const INSET = { top: EDGE, right: EDGE, bottom: EDGE, left: EDGE };

// Picking a piece up puts it on top of the others of its kind. Stickers have
// their own range above the polaroids', so none gets lost under a photo.
const STICKERS_FROM = 1000;
let picked = ABOUT_PIECES.length;

function PieceArt({ piece }: { piece: Piece }) {
  if (piece.kind === "sticker") return <img src={piece.src} alt="" draggable={false} />;
  if (piece.kind === "note") {
    return (
      <span className="about-note">
        <img src={piece.src} alt={piece.alt} draggable={false} />
      </span>
    );
  }
  // The landing page's polaroid (.media-frame-polaroid in styles.css).
  return (
    <div className="media-frame media-frame-polaroid">
      <div className="media-screen">
        <img src={piece.src} alt={piece.alt} style={{ objectPosition: piece.focus }} draggable={false} />
      </div>
    </div>
  );
}

function StagePiece({ piece, order, stage }: { piece: Piece; order: number; stage: RefObject<HTMLElement | null> }) {
  const base = piece.kind === "polaroid" ? 0 : STICKERS_FROM;
  const [z, setZ] = useState(base + order);
  const ref = useDrag<HTMLDivElement>({
    enabled: true,
    hardEdges: true,
    container: () => stage.current,
    inset: () => INSET,
    onGrab: () => setZ(base + ++picked),
  });
  const [x, y, w, turn] = piece.at;
  const [px, py, pw, pturn] = piece.phone;
  const style = {
    "--x": `${x}rem`,
    "--y": `${y}rem`,
    "--w": `${w}rem`,
    "--turn": `${turn}deg`,
    "--phone-x": `${px}rem`,
    "--phone-y": py < 0 ? `calc(100% - ${-py}rem)` : `${py}rem`,
    "--phone-w": `${pw}rem`,
    "--phone-turn": `${pturn}deg`,
    "--n": order,
    zIndex: z,
  } as CSSProperties;

  return (
    <div className="about-piece" data-kind={piece.kind} data-drift={piece.drift} style={style}>
      {/* Dragged and turned here, so the edges are measured against the piece
          as it's seen; it comes in on the layer inside. */}
      <div className="about-drag" ref={ref}>
        <div className="about-art">
          <PieceArt piece={piece} />
        </div>
      </div>
    </div>
  );
}

// The about page: under the strip of color across the top (Waves.tsx), one
// white stage as wide as the page, with a running unicorn over a column of text, and
// polaroids and stickers scattered down both sides. They can all be dragged
// anywhere on the stage, and stop at its edges. Scrolling, they drift up past
// the text (lib/useDrift.ts). The team (components/Team.tsx) comes after it.
// `text` is the manifesto, a paragraph each.
export function AboutPage({ text, team }: { text: string[]; team: Teammate[] }) {
  const stage = useRef<HTMLElement>(null);
  useDrift(stage, EDGE);
  return (
    <>
      <header className="page-header about-sky">
        <SkySlot />
      </header>

      <section className="page-body about" ref={stage} aria-label="About Hard Launch">
        <RunningUnicorn className="about-unicorn" />
        <div className="about-text">
          {text.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
        {ABOUT_PIECES.map((piece, i) => (
          <StagePiece key={piece.id} piece={piece} order={i} stage={stage} />
        ))}
      </section>

      {/* Keyed so someone added or moved in the Studio starts it over: it keeps
          track of who's chosen by position. */}
      {team.length > 0 && <Team key={team.map(({ id }) => id).join()} team={team} />}
    </>
  );
}
