"use client";

import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RATE_BOUNDS } from "../model";

const TOP = 20;
const FOOT = 22;

/**
 * Fills by the rate they paid, in classes of basis points (local to the section: no histogram in the kit). Each class has
 * the same width and its bounds are the ticks of the X axis; the last class is "8 and above". The Y axis has one tick,
 * the fullest class, so no label overlaps. An empty class has no bar.
 */
export function RateHistogram({ counts, label, height }: { counts: readonly number[]; label: string; height: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const plot = height - TOP - FOOT;
  const max = Math.max(0, ...counts);
  const step = width / counts.length;
  return (
    <div ref={ref} className="relative w-full">
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          {counts.map((count, i) => {
            if (count === 0 || max === 0) return null;
            const h = (count / max) * plot;
            return (
              <rect key={i} x={i * step + 1} y={TOP + plot - h} width={Math.max(1, step - 2)} height={h} className="fill-text-primary">
                <title>{`${RATE_BOUNDS[i]}${i < RATE_BOUNDS.length - 1 ? ` to ${RATE_BOUNDS[i + 1]}` : " and above"} bp: ${count} fills`}</title>
              </rect>
            );
          })}
          <line x1={0} x2={width} y1={TOP + plot} y2={TOP + plot} className="stroke-border-strong" strokeWidth={1} />
          {max > 0 && (
            <text x={0} y={TOP - 6} className="mono fill-text-secondary text-[12px]">
              {max} fills
            </text>
          )}
          {RATE_BOUNDS.map((bound, i) => (
            <text key={bound} x={i * step} y={height - 6} textAnchor={i === 0 ? "start" : "middle"} className="mono fill-text-secondary text-[12px]">
              {bound}
            </text>
          ))}
          <text x={width} y={height - 6} textAnchor="end" className="mono fill-text-secondary text-[12px]">
            bp
          </text>
        </svg>
      )}
    </div>
  );
}
