"use client";

import { useEffect, useRef, useState } from "react";
import type { DemoToken } from "./tokens";

/** `rgb(14, 23, 34)` (what the browser computes) to `#0e1722`. */
function rgbToHex(computed: string): string {
  const channels = computed.match(/\d+(\.\d+)?/g)?.slice(0, 3) ?? [];
  if (channels.length < 3) return computed;
  return `#${channels.map((c) => Math.round(Number(c)).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * One token: a painted chip, its name and its value. The value is the colour
 * the browser actually paints, read after mount, so inside a
 * `data-register="paper"` block it shows the paper value without a second list.
 */
export function TokenSwatch({ name, swatchClass }: DemoToken) {
  const chipRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState<string | null>(null);

  useEffect(() => {
    if (chipRef.current) setValue(rgbToHex(getComputedStyle(chipRef.current).backgroundColor));
  }, []);

  return (
    <div className="min-w-0 space-y-2">
      <div
        ref={chipRef}
        className={`${swatchClass} h-12 rounded-control border border-border-subtle`}
        aria-hidden
      />
      <div className="text-[12px] leading-4">
        <div className="truncate text-text-secondary">{name}</div>
        <div className="mono min-h-4 text-text-primary">{value}</div>
      </div>
    </div>
  );
}
