"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

/**
 * The width in px of the element the ref is on, kept up to date. A chart is
 * drawn at the real pixel size of its box (so its 12 px text stays 12 px);
 * until the box is measured the width is 0 and the chart draws nothing.
 */
export function useMeasuredWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);

  const set = useCallback((el: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    ref.current = el;
    if (!el) return;
    setWidth(Math.floor(el.clientWidth));
    observer.current = new ResizeObserver(() => setWidth(Math.floor(el.clientWidth)));
    observer.current.observe(el);
  }, []);

  // A layout pass after mount reads the first width before the first paint of the chart.
  useLayoutEffect(() => {
    if (ref.current) setWidth(Math.floor(ref.current.clientWidth));
  }, []);

  return [set, width] as const;
}

/** Round scale marks between `min` and `max`: about `count` of them, on 1, 2 or 5 times a power of ten. */
export function niceTicks(min: number, max: number, count: number): number[] {
  const span = max - min || Math.abs(max) || 1;
  let step = Math.pow(10, Math.floor(Math.log10(span / count)));
  const e = span / count / step;
  if (e >= 7.5) step *= 10;
  else if (e >= 3.5) step *= 5;
  else if (e >= 1.5) step *= 2;
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) ticks.push(Number(v.toFixed(10)));
  return ticks;
}
