"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { condense, RASTER_LOOK, type RasterHandle, type RasterOptions, type Rect } from "@/components/socle/dot-raster/raster";
import type { PhotoCells } from "@/components/socle/dot-raster/types";

type Pair = readonly [number, number];
interface Framing {
  pitch: number;
  place: Pair;
  a: Pair;
  b: Pair;
}

/** Below this window width a band is laid out for a phone. */
const PHONE = 760;
/** Height of the photograph at the top of the hero on a phone. */
const PHONE_BAND = 208;
const RESIZE_DEBOUNCE_MS = 120;

/** Where each photograph sits in its band, and which way it lets go. Null: this width keeps the plain photograph. */
const FRAMING: Record<DottedPhotoProps["variant"], (width: number, height: number, cells: PhotoCells) => Framing | null> = {
  hero: (width, height, cells) => {
    if (width <= PHONE) {
      const pitch = 7;
      const end = PHONE_BAND / height;
      return { pitch, place: [Math.round((width - cells.cols * pitch) / 2) - 40, -Math.round(cells.rows * pitch * 0.48 - PHONE_BAND / 2)], a: [0, 0.3 * end], b: [0, 1.02 * end] };
    }
    const pitch = 8;
    const right = width < 1200 ? 300 : 80;
    return { pitch, place: [width - cells.cols * pitch + right, -Math.round(cells.rows * pitch * 0.48 - height / 2)], a: [0.86, 0.3], b: [0.46, 0.8] };
  },
  tile: (width) => (window.innerWidth <= PHONE ? null : { pitch: 8, place: [Math.min(0, Math.round((width - 720) / 2)), -40], a: [0.5, 0.16], b: [0.86, 0.94] }),
  close: (width, height, cells) => {
    if (width <= PHONE) return null;
    const pitch = 8;
    const photo = cells.cols * pitch;
    const left = width - photo + Math.round(0.18 * width);
    const from = (left + 0.36 * photo - 24) / width;
    return { pitch, place: [left, Math.round((height - cells.rows * pitch) / 2)], a: [from, 0.5], b: [from - 0.3, 0.5] };
  },
};

interface DottedPhotoProps {
  variant: "hero" | "tile" | "close";
  src: string;
  /** Lighter file for a phone. */
  srcSmall?: string;
  cells: PhotoCells;
  /** Placement of the plain photograph, shown until the dots are drawn and wherever they are not. */
  photoClassName: string;
  /** Size of the drawing in its band, and the mask that keeps the photograph off the text while it condenses. */
  className?: string;
  canvasClassName?: string;
  /** Loads with the page instead of when the band comes near. */
  priority?: boolean;
}

/**
 * A photograph that condenses into its dots once, when its band is first seen
 * (at rest straight away under reduced motion). Framing only: the drawing is
 * the shared engine's. The band is the parent element: the dots start on the
 * grid of its `[data-raster-origin]` and keep clear of every
 * `[data-raster-guard]` inside. Without script the plain photograph stays.
 */
export function DottedPhoto({ variant, src, srcSmall, cells, photoClassName, className, canvasClassName, priority = false }: DottedPhotoProps) {
  const box = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const art = box.current;
    const img = image.current;
    const surface = canvas.current;
    const band = art?.parentElement;
    if (!art || !img || !surface || !band) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let handle = null as RasterHandle | null;
    let settled = false;
    let drawnWidth = 0;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const draw = () => {
      const width = art.clientWidth;
      const height = art.clientHeight;
      if (!width || !height || !img.naturalWidth) return;
      drawnWidth = width;
      handle?.cancel();
      const framing = FRAMING[variant](width, height, cells);
      if (!framing) {
        delete art.dataset.dotted;
        return;
      }
      const at = art.getBoundingClientRect();
      const guard: Rect[] = [];
      band.querySelectorAll<HTMLElement>("[data-raster-guard]").forEach((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        // Lines of text one by one; a "box" is kept clear whole, for what is still to land in it.
        const rects = element.dataset.rasterGuard === "box" ? [element.getBoundingClientRect()] : range.getClientRects();
        for (const r of rects) guard.push([r.left - at.left, r.top - at.top, r.right - at.left, r.bottom - at.top]);
      });
      const origin = (band.querySelector("[data-raster-origin]") ?? band).getBoundingClientRect();
      const options: RasterOptions = {
        ...RASTER_LOOK,
        ...framing,
        origin: [origin.left - at.left, origin.top - at.top],
        isoMin: 16,
        guard,
        settle: !still && !settled,
      };
      // The phone file is smaller: the same cells, fewer source pixels each.
      handle = condense(art, img, surface, { ...cells, block: img.naturalWidth / cells.cols }, options);
      if (!handle) return;
      settled = true;
      art.dataset.dotted = "";
    };

    const resized = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => art.clientWidth !== drawnWidth && draw(), RESIZE_DEBOUNCE_MS);
    });
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      Promise.all([document.fonts?.ready, img.decode().catch(() => undefined)]).then(() => {
        if (cancelled) return;
        draw();
        resized.observe(art);
      });
    }, { threshold: 0.2 });
    seen.observe(art);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      seen.disconnect();
      resized.disconnect();
      handle?.cancel();
    };
  }, [variant, cells]);

  return (
    <div ref={box} aria-hidden className={cn("group/dots pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <picture>
        {srcSmall && <source media={`(max-width: ${PHONE}px)`} srcSet={srcSmall} />}
        {/* The dot engine reads this very element, so it is a plain same-origin image. */}
        <img ref={image} src={src} alt="" decoding="async" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} className={cn("absolute max-w-none group-data-[dotted]/dots:invisible", photoClassName)} />
      </picture>
      <canvas ref={canvas} className={cn("absolute inset-0 hidden group-data-[dotted]/dots:block", canvasClassName)} />
    </div>
  );
}
