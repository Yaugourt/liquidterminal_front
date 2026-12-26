"use client";

import { useEffect, useState } from "react";

/** Whether an element is in the window: `ref` goes on it. Without `IntersectionObserver` it counts as on screen. */
export function useOnScreen<E extends Element>(): [(node: E | null) => void, boolean] {
  const [node, setNode] = useState<E | null>(null);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setOnScreen(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => setOnScreen(entries[entries.length - 1]?.isIntersecting ?? false));
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, onScreen];
}

/** The visitor's clock, moved every `periodMs`; `null` until mounted, so the server and the first render agree. */
export function useNow(periodMs: number): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), periodMs);
    return () => clearInterval(timer);
  }, [periodMs]);
  return now;
}
