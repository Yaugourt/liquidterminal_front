import { useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from "react";
import type { TipAnchor } from "@/components/socle/RowTip";

/** How far from a dot the pointer still takes it, px. */
const REACH = 18;

interface PlacedDot {
  id: string;
  cx: number;
  cy: number;
}

/**
 * The dot a chart speaks about: the one nearest to the pointer, or the next one with the arrow keys (`placed` is in the order
 * they walk). Home, End and Escape too. Spread `handlers` on the box the dots are placed in.
 */
export function useDotCursor<D extends PlacedDot>(placed: readonly D[], radius: number, describe: (id: string) => string) {
  const [active, setActive] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const [spoken, setSpoken] = useState("");
  const now = placed.find((dot) => dot.id === active) ?? null;

  const show = (dot: D | null, rect: DOMRect) => {
    setActive(dot?.id ?? null);
    setAnchor(dot ? { key: dot.id, x: rect.left + dot.cx, y: rect.top + dot.cy - radius } : null);
  };
  const onPointer = (event: PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const [px, py] = [event.clientX - rect.left, event.clientY - rect.top];
    let best: D | null = null;
    let reach = REACH;
    for (const dot of placed) {
      const far = Math.hypot(dot.cx - px, dot.cy - py);
      if (far < reach) [best, reach] = [dot, far];
    }
    if ((best?.id ?? null) !== active) show(best, rect);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.key === "Escape") return show(null, rect);
    const index = placed.findIndex((dot) => dot.id === active);
    const next = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, Home: 0, End: placed.length - 1 }[event.key];
    if (next === undefined || placed.length === 0) return;
    event.preventDefault();
    const dot = placed[Math.min(placed.length - 1, Math.max(0, next))];
    show(dot, rect);
    setSpoken(describe(dot.id));
  };
  const handlers = {
    onPointerMove: onPointer,
    onPointerDown: onPointer,
    onPointerLeave: (event: PointerEvent<HTMLElement>) => event.pointerType === "mouse" && show(null, event.currentTarget.getBoundingClientRect()),
    onKeyDown,
    onBlur: (event: FocusEvent<HTMLElement>) => show(null, event.currentTarget.getBoundingClientRect()),
  };
  return { now, anchor, spoken, handlers };
}
