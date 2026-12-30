"use client";

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "../RowTip";

interface SlotCursorOptions {
  /** How many slots the chart has. */
  count: number;
  /** Accessible name of the chart. */
  label: string;
  /** The slot under a pointer, `x` px from the left of the box. */
  slotAt: (x: number) => number;
  /** Where the tip of a slot points, in px from the top left of the box. */
  placeOf: (index: number) => { x: number; y: number };
  /** What the tip says about a slot: read aloud when the keyboard comes to it. */
  tip: (index: number) => ReactNode;
}

/**
 * The cursor of a chart made of slots side by side (bars by day, by hour): the pointer, the arrow keys, Home, End and
 * Escape move one cursor and its tip. Spread `box` on the chart's box, draw `index` in it, and put `tip` at its end: the
 * card, and the same words in a live region when the keyboard moves, so a screen reader hears each slot.
 */
export function useSlotCursor({ count, label, slotAt, placeOf, tip }: SlotCursorOptions) {
  const [cursor, setCursor] = useState<{ index: number; anchor: TipAnchor; byKeyboard: boolean } | null>(null);
  // A series that got shorter leaves the cursor past its end.
  const index = cursor && cursor.index < count ? cursor.index : null;

  const show = (next: number, box: Element, clientY?: number) => {
    const rect = box.getBoundingClientRect();
    const at = placeOf(next);
    const y = Math.max(rect.top + at.y, clientY === undefined ? 0 : clientY - 24, rect.top + 4);
    setCursor({ index: next, anchor: { key: String(next), x: rect.left + at.x, y }, byKeyboard: clientY === undefined });
  };

  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (count === 0) return;
    const left = event.currentTarget.getBoundingClientRect().left;
    show(Math.min(count - 1, Math.max(0, slotAt(event.clientX - left))), event.currentTarget, event.clientY);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setCursor(null);
    if (count === 0) return;
    // The first arrow lands on the newest slot, the next ones move from there.
    const from = index ?? count - 1;
    const move = index === null ? 0 : 1;
    const next = event.key === "ArrowLeft" ? from - move : event.key === "ArrowRight" ? from + move : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : null;
    if (next === null) return;
    event.preventDefault();
    show(Math.min(count - 1, Math.max(0, next)), event.currentTarget);
  };

  return {
    /** The slot the cursor is on, null without one. */
    index,
    box: {
      tabIndex: 0,
      role: "group",
      "aria-label": `${label}. Arrow keys move from one bar to the next.`,
      onPointerMove: onPointer,
      onPointerDown: onPointer,
      onPointerLeave: (event: PointerEvent<HTMLDivElement>) => event.pointerType === "mouse" && setCursor(null),
      onKeyDown,
      onBlur: () => setCursor(null),
    },
    tip: (
      <>
        <span aria-live="polite" className="sr-only">
          {index !== null && cursor?.byKeyboard ? tip(index) : null}
        </span>
        <RowTipCard anchor={index === null || !cursor ? null : cursor.anchor}>{index === null ? null : tip(index)}</RowTipCard>
      </>
    ),
  };
}
