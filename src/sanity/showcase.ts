import type { SHOWCASE_QUERY_RESULT } from "../../sanity.types";
import { mediaShowcase, type MediaComponent, type MediaExample, type MediaKind, type Slide } from "../data/content";
import { framedUrl } from "./taglineAssets";

const WIDTH = 1000; // about 2x the largest a card's screen is drawn

type Featured = SHOWCASE_QUERY_RESULT["featured"];
type Company = Omit<Featured[number], "media" | "id"> & { id: string | null };
type Piece = NonNullable<Featured[number]["media"]>[number];

// Cropped for the card it's on, which needn't be the one it's tagged for.
// A zine is a slide for each spread, or only its first on another kind of card.
function toSlides(piece: Piece, frame: MediaKind): Slide[] {
  if (frame === "placeholder") return [];
  const caption = piece.caption ?? "";
  if (piece._type === "mediaZine") {
    const pages = (piece.pages ?? []).filter((page) => page.asset);
    return (frame === "zine" ? pages : pages.slice(0, 1)).map((page, i, { length }) => ({
      kind: "image",
      src: framedUrl(page, frame, WIDTH),
      caption: length > 1 ? `${caption}, spread ${i + 1} of ${length}` : caption,
    }));
  }
  if (piece._type === "mediaVideo") {
    const src = piece.light?.clipUrl ?? piece.videoUrl;
    const still = piece.poster?.asset ? piece.poster : piece.light?.still;
    return src ? [{ kind: "video", src, poster: still?.asset ? framedUrl(still, frame, WIDTH) : undefined, caption }] : [];
  }
  return piece.image?.asset ? [{ kind: "image", src: framedUrl(piece.image, frame, WIDTH), caption }] : [];
}

// The pill's colors: the company's own, or a tint of its name's.
function toTag({ palette, color }: Company) {
  const fg = palette?.foreground ?? color ?? "#3d3d3d";
  return { bg: palette?.background ?? `color-mix(in srgb, ${fg} 20%, white)`, fg };
}

function toExample(company: Company, piece: Piece, frame: MediaKind): MediaExample[] {
  return toSlides(piece, frame).map((slide, i) => ({
    id: company.id ?? "",
    key: `${piece._key}-${i}`,
    piece: piece._key,
    name: company.name ?? "",
    year: company.year ?? "",
    tag: toTag(company),
    slide,
  }));
}

// One kind of work across the featured companies, taking turns: everyone's first
// piece, then everyone's second, so one company's don't all come in a row. Each
// piece is a list, so a zine's spreads stay together.
function featuredOf(kind: MediaKind, featured: Featured): MediaExample[][] {
  const each = featured.map((company) =>
    (company.media ?? [])
      .filter((piece) => piece.kind === kind)
      .map((piece) => toExample(company, piece, kind))
      .filter((examples) => examples.length > 0),
  );
  const turns = Math.max(0, ...each.map((pieces) => pieces.length));
  return Array.from({ length: turns }, (_, turn) => each.flatMap((pieces) => (pieces[turn] ? [pieces[turn]] : []))).flat();
}

// The landing page's cards (mediaShowcase in data/content.ts), filled with the
// Studio's work: a card's own list, in its order, or featured work of its kind.
// Cards of the same kind deal that between them. A card with nothing to show is
// left out.
export function toShowcase({ chosen, featured }: SHOWCASE_QUERY_RESULT): MediaComponent[] {
  return mediaShowcase
    .map((slot) => {
      const own = (chosen?.[slot.id] ?? []).flatMap(({ company, work }) =>
        company && work ? toExample(company, work, slot.kind) : [],
      );
      if (own.length > 0) return { ...slot, examples: own };
      const sameKind = mediaShowcase.filter(({ kind }) => kind === slot.kind);
      const nth = sameKind.indexOf(slot);
      return { ...slot, examples: featuredOf(slot.kind, featured).filter((_, i) => i % sameKind.length === nth).flat() };
    })
    .filter(({ examples }) => examples.length > 0);
}
