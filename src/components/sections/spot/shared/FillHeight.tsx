"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";

/**
 * A drawing that takes the height its panel has left, and never less than `min` px: two panels of a row end at the same
 * line without an empty space in either. The drawing is told its height in px, because a chart is drawn at its real size.
 * A Capture image has no row to fill, and a stretched chart would not fit in it: a second drawing, `image` px high and
 * out of sight on screen, is the one the image shows. To move into the kit.
 */
export function FillHeight({ min, image, children }: { min: number; image: number; children: (height: number) => ReactNode }) {
  const [height, setHeight] = useState(min);
  const observer = useRef<ResizeObserver | null>(null);
  const attach = useCallback(
    (element: HTMLDivElement | null) => {
      observer.current?.disconnect();
      observer.current = null;
      if (!element) return;
      const read = () => setHeight(Math.max(min, Math.floor(element.clientHeight)));
      read();
      observer.current = new ResizeObserver(read);
      observer.current.observe(element);
    },
    [min]
  );
  return (
    <>
      <div ref={attach} data-capture-hide className="relative min-w-0 flex-1" style={{ minHeight: min }}>
        <div className="absolute inset-x-0 top-0">{children(height)}</div>
      </div>
      <div aria-hidden data-capture-only className="relative h-0 min-w-0 [[data-capture-frame]_&]:h-auto">
        <div className="invisible absolute inset-x-0 top-0 [[data-capture-frame]_&]:visible [[data-capture-frame]_&]:static">{children(image)}</div>
      </div>
    </>
  );
}
