"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Mounts its children once they are about to be on screen, and keeps them mounted. A panel that owns a read (a
 * history) asks for nothing until its place is within `margin` px of the viewport, so a visitor who never scrolls to
 * it never costs a request. The place holds `height` px meanwhile so the page does not jump. Without
 * `IntersectionObserver` the children mount at once. To move into the kit.
 */
export function WhenVisible({ children, height, margin = 600 }: { children: ReactNode; height: number; margin?: number }) {
  const place = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen) return;
    const element = place.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: `${margin}px 0px` }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [seen, margin]);
  return seen ? <>{children}</> : <div ref={place} aria-hidden style={{ minHeight: height }} />;
}
