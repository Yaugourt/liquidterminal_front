"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { TipAnchor } from "@/components/socle/RowTip";

interface CursorOptions {
  /** Positions the cursor stops at, 0 to `count - 1`. */
  count: number;
  /** The x of a stop, px from the left of the box, and the stop nearest to an x. */
  x: (index: number) => number;
  nearest: (px: number) => number;
  /** Where a tip opened by the keyboard stands, px from the top of the box. */
  top: number;
  /** One stop in words, for a screen reader. */
  describe: (index: number) => string;
}

/** The cursor of a drawn chart with a time or hour axis: it follows the pointer, the arrow keys, Home and End. */
export function useCursor({ count, x, nearest, top, describe }: CursorOptions) {
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const [spoken, setSpoken] = useState("");
  const stop = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + x(index), y: clientY === undefined ? rect.top + top + 20 : Math.max(rect.top + 4, clientY - 20) });
  const onPointer = (event: PointerEvent<HTMLElement>) => {
    if (count === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    stop(Math.min(count - 1, Math.max(0, nearest(event.clientX - rect.left))), rect, event.clientY);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const now = anchor?.index ?? count;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: count - 1 }[event.key];
    if (next === undefined || count === 0) return;
    event.preventDefault();
    const index = Math.min(count - 1, Math.max(0, next));
    stop(index, event.currentTarget.getBoundingClientRect());
    setSpoken(describe(index));
  };
  return {
    index: anchor && anchor.index < count ? anchor.index : null,
    anchor,
    spoken,
    handlers: {
      tabIndex: 0,
      onPointerMove: onPointer,
      onPointerDown: onPointer,
      onPointerLeave: (event: PointerEvent<HTMLElement>) => event.pointerType === "mouse" && setAnchor(null),
      onBlur: () => setAnchor(null),
      onKeyDown,
    },
  };
}
