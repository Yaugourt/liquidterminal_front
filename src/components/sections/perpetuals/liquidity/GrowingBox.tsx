"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";

/**
 * A box that takes the height its panel has to spare (two panels of a row are the same height), at least `min` px,
 * and tells its content that height: a chart drawn at the real size of its box then fills the panel instead of
 * leaving a void under it. The content sits in an absolutely placed layer so it never sets the box's own height.
 * To move into the kit (the charts take a fixed height today).
 */
export function GrowingBox({ min, children }: { min: number; children: (height: number) => ReactNode }) {
  const [height, setHeight] = useState(min);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      observer.current?.disconnect();
      observer.current = null;
      if (!el) return;
      setHeight(Math.max(min, Math.floor(el.clientHeight)));
      observer.current = new ResizeObserver(() => setHeight(Math.max(min, Math.floor(el.clientHeight))));
      observer.current.observe(el);
    },
    [min]
  );
  return (
    <div ref={ref} style={{ minHeight: min }} className="relative min-w-0 flex-1">
      <div className="absolute inset-x-0 top-0">{children(height)}</div>
    </div>
  );
}
