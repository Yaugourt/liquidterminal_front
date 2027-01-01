"use client";

import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { useSlotCursor } from "@/components/socle/charts/useSlotCursor";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { RATE_BOUNDS, shareText } from "../model";

const TOP = 20;
const FOOT = 22;

/** A class in words: "0.5 to 1 bp", "8 bp and above". */
const className = (i: number) => (i < RATE_BOUNDS.length - 1 ? `${RATE_BOUNDS[i]} to ${RATE_BOUNDS[i + 1]} bp` : `${RATE_BOUNDS[i]} bp and above`);

/**
 * Fills by the rate they paid, in classes of basis points (local to the section: no histogram in the kit). Each class has
 * the same width and its bounds are the ticks of the X axis; the last class is "8 and above". The Y axis has one tick,
 * the fullest class, so no label overlaps. An empty class has no bar. The pointer, a tap and the arrow keys move one tip.
 */
export function RateHistogram({ counts, label, height }: { counts: readonly number[]; label: string; height: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const plot = height - TOP - FOOT;
  const max = Math.max(0, ...counts);
  const all = counts.reduce((sum, count) => sum + count, 0);
  const step = width / counts.length;
  const tall = (i: number) => (max > 0 ? (counts[i] / max) * plot : 0);
  const { index, box, tip } = useSlotCursor({
    count: counts.length,
    label,
    slotAt: (px) => (step > 0 ? Math.floor(px / step) : 0),
    placeOf: (i) => ({ x: (i + 0.5) * step, y: TOP + plot - tall(i) }),
    tip: (i) => (
      <>
        <TipTitle>{className(i)}</TipTitle>
        <TipLine><TipFigure label="Fills" value={`${counts[i]} of ${all}`} /></TipLine>
        {all > 0 && <TipLine><TipFigure label="Share" value={shareText(counts[i] / all)} /></TipLine>}
      </>
    ),
  });
  return (
    <div ref={ref} data-chart="pf-rates" {...box} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]">
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible">
          {index !== null && <rect x={index * step} y={TOP} width={step} height={plot} fillOpacity={0.1} className="fill-text-primary" />}
          {counts.map((count, i) => (count === 0 ? null : <rect key={i} x={i * step + 1} y={TOP + plot - tall(i)} width={Math.max(1, step - 2)} height={tall(i)} className="fill-text-primary" />))}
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
      {tip}
    </div>
  );
}
