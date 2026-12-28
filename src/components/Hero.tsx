"use client";

import { useLayoutEffect, useRef } from "react";
import { Clouds } from "./Clouds";
import { THUMBNAIL_LAYOUT, type MediaComponent } from "../data/content";
import type { TaglineAsset } from "../data/tagline";
import { popHero } from "../lib/intro";
import { GridThumbnails, HeroThumbnails } from "./CyclingMedia";
import { MEDIA_DRAGGABLE, MediaShowcase } from "./MediaShowcase";
import { SkySlot } from "./Sky";
import { Socials } from "./Socials";
import { Tagline, TaglineBelow } from "./Tagline";

export function Hero({ taglineAssets, showcase }: { taglineAssets: TaglineAsset[]; showcase: MediaComponent[] }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => (ref.current ? popHero(ref.current) : undefined), []);
  return (
    <section id="top" className="hero" ref={ref}>
      <SkySlot />
      <Socials hero />
      {THUMBNAIL_LAYOUT !== "media" && (
        <div className="hero-content">
          <Tagline />
        </div>
      )}
      <div className="hero-grid" data-layout={THUMBNAIL_LAYOUT}>
        {THUMBNAIL_LAYOUT === "media" ? (
          <MediaShowcase items={showcase} />
        ) : THUMBNAIL_LAYOUT === "feature" ? (
          <HeroThumbnails />
        ) : (
          <GridThumbnails columns={THUMBNAIL_LAYOUT === "grid-2x2" ? 2 : 3} />
        )}
      </div>
      {THUMBNAIL_LAYOUT === "media" && (
        <>
          <TaglineBelow assets={taglineAssets} />
          <Clouds front className="front-clouds" />
          {/* Only ever seen round a card dragged up past it. */}
          {MEDIA_DRAGGABLE && <Clouds front className="top-clouds" />}
        </>
      )}
    </section>
  );
}
