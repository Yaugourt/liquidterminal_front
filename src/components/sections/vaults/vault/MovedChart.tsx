"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { WindowFigures } from "@/services/vaults";
import { valueTicks } from "../shared/chart-frame";
import { usdAxis } from "../shared/format";
import { INK } from "../shared/ink";

export interface MovedGroup {
  label: string;
  figures: WindowFigures;
}

const TOP = 8;
const FOOT = 24;

/**
 * Net flow, gain and, outlined, the change of value they add up to, by window on one scale. Local to the section.
 * It takes the height its panel has left, so the panel never ends on a hole beside a taller neighbour.
 */
export function MovedChart({ groups, label, tall = false }: { groups: readonly MovedGroup[]; label: string; tall?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [{ width, height }, setBox] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setBox({ width: Math.floor(box.clientWidth), height: Math.floor(box.clientHeight) }));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const all = groups.flatMap(({ figures }) => [figures.netFlowUsd ?? 0, figures.gainUsd, figures.changeUsd]);
  const low = Math.min(0, ...all);
  const high = Math.max(0, ...all);
  const pad = (high - low || 1) * 0.04;
  const [from, to] = [low < 0 ? low - pad : 0, high > 0 ? high + pad : 0];
  const ticks = valueTicks(from, to, 3);
  const axis = usdAxis(ticks);
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = width - gutter;
  const base = height - FOOT;
  const y = (value: number) => TOP + (base - TOP) * (1 - (value - from) / (to - from || 1));
  const slot = groups.length > 0 ? right / groups.length : 0;
  const bar = Math.min(28, slot / 5);
  return (
    <div ref={ref} className={cn("relative w-full flex-1", tall ? "min-h-[300px]" : "min-h-[200px]")}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="absolute left-0 top-0 block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          {groups.map(({ label: name, figures }, index) => {
            const middle = (index + 0.5) * slot;
            const drawn = [
              { value: figures.netFlowUsd ?? 0, className: INK.indigo.fill },
              { value: figures.gainUsd, className: INK.blue.fill },
              { value: figures.changeUsd, className: "fill-none stroke-text-primary" },
            ];
            return (
              <g key={name}>
                {drawn.map(({ value, className }, i) => {
                  const px = Math.abs(y(value) - y(0));
                  return px < 2 ? null : <rect key={i} x={middle + (i - 1.5) * (bar + 3)} y={Math.min(y(value), y(0))} width={bar} height={px} className={className} />;
                })}
                <text x={middle} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{name}</text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
