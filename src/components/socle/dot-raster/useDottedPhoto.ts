"use client";

import { useEffect, type RefObject } from "react";
import { condense, RASTER_LOOK, type RasterHandle, type RasterOptions, type Rect } from "./raster";
import type { PhotoCells } from "./types";

interface DottedPhotoRefs {
  /** The box the dots fill; its client size is the drawing size. */
  art: RefObject<HTMLElement | null>;
  img: RefObject<HTMLImageElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  /** The page title: the dot grid starts on its top-left corner. */
  title: RefObject<HTMLElement | null>;
  /** Holds the text the dots keep clear of (every `[data-raster-guard]` inside). */
  text: RefObject<HTMLElement | null>;
}

/** Below this box width the photograph is framed for a phone. */
const PHONE_BOX_WIDTH = 600;
/** The redraw waits for the window to stop resizing. */
const RESIZE_DEBOUNCE_MS = 120;

/**
 * Condenses the header photograph into dots once the photograph, the fonts and
 * the band's size are known, and again when the band's width changes. The
 * photograph stays visible until the first draw succeeds (and stays if it
 * cannot). The settle animation plays once, never under reduced motion.
 */
export function useDottedPhoto(refs: DottedPhotoRefs, cells: PhotoCells | undefined): void {
  useEffect(() => {
    const box = refs.art.current;
    const img = refs.img.current;
    const canvas = refs.canvas.current;
    const title = refs.title.current;
    const text = refs.text.current;
    if (!cells || !box || !img || !canvas || !title || !text) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let handle = null as RasterHandle | null;
    let settled = false;
    let ready = false;
    let drawnWidth = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    /** Frames the photograph for the band's width, then draws. Returns false when the band has no size yet. */
    const draw = (): boolean => {
      if (!ready || !box.clientWidth || !box.clientHeight) return false;
      const width = box.clientWidth;
      const phone = width < PHONE_BOX_WIDTH;
      const pitch = window.innerWidth < 900 ? 7 : 8;
      const photoWidth = cells.cols * pitch;
      const frame = phone
        ? { place: [Math.round((width - photoWidth) / 2) - 60, -160], a: [0, 0.14], b: [0, 0.6] }
        : { place: [width - photoWidth + 40, -170], a: [0.84, 0], b: [0.5, 1] };
      const boxRect = box.getBoundingClientRect();
      const titleRect = title.getBoundingClientRect();
      const guard: Rect[] = [];
      text.querySelectorAll<HTMLElement>("[data-raster-guard]").forEach((el) => {
        if (!el.offsetWidth) return;
        const r = el.getBoundingClientRect();
        guard.push([r.left - boxRect.left, r.top - boxRect.top, r.right - boxRect.left, r.bottom - boxRect.top]);
      });
      const options: RasterOptions = {
        ...RASTER_LOOK,
        pitch,
        origin: [titleRect.left - boxRect.left, titleRect.top - boxRect.top],
        place: [frame.place[0], frame.place[1]],
        a: [frame.a[0], frame.a[1]],
        b: [frame.b[0], frame.b[1]],
        guard,
        settle: !reduceMotion && !settled,
      };
      handle?.cancel();
      const next = condense(box, img, canvas, cells, options);
      if (!next) return false;
      handle = next;
      settled = true;
      drawnWidth = width;
      box.dataset.dotted = "";
      return true;
    };

    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (box.clientWidth !== drawnWidth) draw();
      }, RESIZE_DEBOUNCE_MS);
    });

    let cancelled = false;
    Promise.all([document.fonts?.ready, img.decode?.().catch(() => undefined)]).then(() => {
      if (cancelled) return;
      ready = true;
      draw();
      observer.observe(box);
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      observer.disconnect();
      handle?.cancel();
    };
  }, [refs.art, refs.img, refs.canvas, refs.title, refs.text, cells]);
}
