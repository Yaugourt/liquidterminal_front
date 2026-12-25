"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

/**
 * The height in px of the element the ref is on, kept up to date: for a chart that takes the free height of its
 * panel. Put the ref on a box whose height the layout decides (a flex item that grows), never on the chart's own
 * box, or the chart's height would set the height it reads. 0 until measured.
 */
export function useMeasuredHeight<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [height, setHeight] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);

  const set = useCallback((el: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    ref.current = el;
    if (!el) return;
    setHeight(Math.floor(el.clientHeight));
    observer.current = new ResizeObserver(() => setHeight(Math.floor(el.clientHeight)));
    observer.current.observe(el);
  }, []);

  useLayoutEffect(() => {
    if (ref.current) setHeight(Math.floor(ref.current.clientHeight));
  }, []);

  return [set, height] as const;
}
