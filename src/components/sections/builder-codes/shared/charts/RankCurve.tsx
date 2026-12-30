"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";

export interface CurveLine {
  key: string;
  /** Written beside the line, at its end. */
  name: string;
  stroke: string;
  dot: string;
  /** The share held by the 1, 2, 3… largest: a fraction a rank, never going down. */
  values: readonly number[];
}

const TOP = 14;
const BOTTOM = 26;
const GUTTER = 44;
const RIGHT = 10;
const STOPS = [1, 10, 25, 50, 75, 100];

/**
 * The share of a total held by the largest, rank after rank: a line that climbs at once says a few hold most of it. From
 * 0 to 100 %, so its distance to the top is what the others hold. Each step of `stops` can carry a dot (the tiers a table
 * gives). The arrow keys move the cursor from rank to rank.
 */
export function RankCurve({ lines, dots, label, tip, height = 260 }: { lines: readonly CurveLine[]; dots: readonly number[]; label: string; tip: (rank: number) => ReactNode; height?: number }) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { rank: number }) | null>(null);
  const ranks = Math.max(0, ...lines.map((line) => line.values.length));
  const plot = height - TOP - BOTTOM;
  const span = Math.max(0, width - GUTTER - RIGHT);
  const x = (rank: number) => GUTTER + (span * (rank - 1)) / Math.max(1, ranks - 1);
  const y = (share: number) => TOP + plot * (1 - Math.min(1, share));
  const marks = STOPS.filter((stop) => stop <= ranks);

  const show = (rank: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(rank), rank, x: rect.left + x(rank), y: clientY === undefined ? rect.top + TOP + 20 : Math.max(rect.top + 4, clientY - 20) });
  const point = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (ranks === 0 || span === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    show(Math.min(ranks, Math.max(1, Math.round(((event.clientX - rect.left - GUTTER) / span) * (ranks - 1)) + 1)), rect, event.clientY);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const from = anchor?.rank ?? 1;
    const next = { ArrowLeft: from - 1, ArrowRight: from + (anchor ? 1 : 0), Home: 1, End: ranks }[event.key];
    if (next === undefined || ranks === 0) return;
    event.preventDefault();
    show(Math.min(ranks, Math.max(1, next)), event.currentTarget.getBoundingClientRect());
  };

  return (
    <div ref={boxRef} data-chart="rank-curve" role="group" tabIndex={0} aria-label={`${label}. Arrow keys move from one rank to the next.`} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={point} onPointerDown={point} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && ranks > 1 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
            <g key={tick}>
              <line x1={GUTTER} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={GUTTER - 6} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
                {`${tick * 100}%`}
              </text>
            </g>
          ))}
          {anchor && <line x1={x(anchor.rank)} x2={x(anchor.rank)} y1={TOP} y2={y(0)} strokeWidth={1} className="stroke-border-strong" />}
          {lines.map((line) => (
            <polyline key={line.key} fill="none" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" className={line.stroke} points={line.values.map((value, index) => `${x(index + 1).toFixed(1)},${y(value).toFixed(1)}`).join(" ")} />
          ))}
          {lines.map((line) => dots.map((rank) => line.values[rank - 1] !== undefined && <circle key={`${line.key}${rank}`} cx={x(rank)} cy={y(line.values[rank - 1])} r={3.5} strokeWidth={1.5} className={`stroke-surface ${line.dot}`} />))}
          {anchor && lines.map((line) => line.values[anchor.rank - 1] !== undefined && <circle key={line.key} cx={x(anchor.rank)} cy={y(line.values[anchor.rank - 1])} r={4} className={line.dot} />)}
          {marks.map((rank) => (
            <g key={rank}>
              <line x1={x(rank)} x2={x(rank)} y1={y(0)} y2={y(0) + 4} strokeWidth={1} className="stroke-border-strong" />
              <text x={x(rank)} y={height - 7} textAnchor={rank === ranks ? "end" : "middle"} data-axis-label className="mono fill-text-secondary text-[12px]">
                {rank}
              </text>
            </g>
          ))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor ? tip(anchor.rank) : null}</RowTipCard>
    </div>
  );
}
