"use client";

import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Where a tip points: a viewport position, and the key of the row it speaks about. */
export interface TipAnchor {
  key: string;
  x: number;
  y: number;
}

/**
 * The state of a row tip for one table or list: which row it is on and where.
 * `show` is called by a pointer or a focus event of a cell; `hide` by the
 * leave. Keeps the DOM free of one tooltip per row.
 */
export function useRowTip() {
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const show = useCallback((key: string, x: number, y: number) => setAnchor((current) => (current && current.key === key && current.x === x && current.y === y ? current : { key, x, y })), []);
  const hide = useCallback(() => setAnchor(null), []);
  return { anchor, show, hide };
}

/**
 * The tip of a row: a small card above the row, following the pointer along
 * the row (or centred on the focused cell). It lists the figures the row has
 * no column for. Pointer and focus only: it holds nothing the screen needs.
 * Rendered in a portal so no panel clips it.
 */
export function RowTipCard({ anchor, children }: { anchor: TipAnchor | null; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState({ dx: 0, flip: false });

  // Keep the card inside the viewport: slide it sideways, and drop it under the row when there is no room above.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !anchor) return;
    const box = el.getBoundingClientRect();
    const margin = 8;
    const left = anchor.x - box.width / 2;
    const dx = left < margin ? margin - left : left + box.width > window.innerWidth - margin ? window.innerWidth - margin - (left + box.width) : 0;
    setShift({ dx, flip: anchor.y - box.height - 12 < margin });
  }, [anchor]);

  if (!anchor || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      style={{ left: anchor.x + shift.dx, top: anchor.y, transform: shift.flip ? "translate(-50%, 12px)" : "translate(-50%, calc(-100% - 6px))" }}
      className="pointer-events-none fixed z-[60] max-w-[min(360px,calc(100vw-16px))] rounded-[3px] border border-border-subtle bg-surface-3 px-2 py-1.5 text-[12px] leading-4 text-text-primary shadow-lg"
    >
      {children}
    </div>,
    document.body
  );
}

/** A line of a tip: a quiet label, then its figure in mono. */
export function TipFigure({ label, value, tone }: { label: string; value: ReactNode; tone?: "up" | "down" }) {
  return (
    <span className="whitespace-nowrap">
      <span className="text-text-secondary">{label}</span>{" "}
      <b className={tone === "up" ? "mono font-medium text-up" : tone === "down" ? "mono font-medium text-down" : "mono font-medium"}>{value}</b>
    </span>
  );
}

/** The title line of a tip: what the row is. */
export function TipTitle({ children }: { children: ReactNode }) {
  return <b className="block font-semibold">{children}</b>;
}

/** Figures of a tip on one line, a dot between them; wrap them in a `TipLine` per line. */
export function TipLine({ children }: { children: ReactNode }) {
  return <span className="flex flex-wrap items-baseline gap-x-2">{children}</span>;
}
