"use client";

import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import type { SpotAuction } from "@/services/spot";
import { hypeAmount } from "../../shared/labels";

const TOP = 22;
const BOTTOM = 24;
/** The width of one character of a 12 px mono label. */
const CHAR = 7.4;

/**
 * The slot of the deploy auction drawn: the price it asks falls in a straight line from its start to the floor over the
 * slot (flat when it starts at the floor), a dashed line marks the moment of the read, and a sold slot shows the price
 * paid. The drawing is a schedule and one reading: nothing moves between two reads.
 */
export function AuctionChart({ auction, readAt, height }: { auction: SpotAuction; readAt: number | null; height: number }) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const { startAt, endAt, startHype, floorHype, priceHype, soldHype } = auction;
  const ceiling = Math.max(startHype, floorHype, soldHype ?? 0) * 1.15 || 1;
  const marks = [...new Set([startHype, floorHype, ...(soldHype === null ? [] : [soldHype])])];
  const gutter = Math.ceil(Math.max(...marks.map((mark) => hypeAmount(mark).length)) * CHAR) + 8;
  const plot = height - TOP - BOTTOM;
  const y = (value: number) => TOP + plot * (1 - value / ceiling);
  const x = (at: number) => gutter + Math.max(0, Math.min(1, (at - startAt) / (endAt - startAt || 1))) * (width - gutter - 6);
  const inSlot = readAt !== null && readAt >= startAt && readAt < endAt;
  const label = `The price the slot asks, from ${hypeAmount(startHype)} HYPE at its start to the floor of ${hypeAmount(floorHype)} HYPE at its end${soldHype === null ? "" : `, sold for ${hypeAmount(soldHype)} HYPE`}`;
  // Two marks closer than a line of text are written once, the higher one.
  const written = [...marks].sort((a, b) => b - a).reduce<number[]>((kept, mark) => (kept.every((other) => Math.abs(y(other) - y(mark)) >= 14) ? [...kept, mark] : kept), []);

  return (
    <div ref={boxRef} data-chart="auction" style={{ height }} className="w-full">
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          <line x1={gutter} x2={width} y1={y(0)} y2={y(0)} className="stroke-border-strong" strokeWidth={1} />
          {written.map((mark) => (
            <g key={mark}>
              <line x1={gutter} x2={width} y1={y(mark)} y2={y(mark)} className="stroke-border-subtle" strokeWidth={1} />
              <text x={gutter - 8} y={y(mark) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
                {hypeAmount(mark)}
              </text>
            </g>
          ))}
          <path d={`M ${x(startAt)} ${y(startHype)} L ${x(endAt)} ${y(floorHype)}`} className="stroke-series-1" strokeWidth={2} fill="none" />
          {soldHype !== null && <line data-sold x1={gutter} x2={width - 6} y1={y(soldHype)} y2={y(soldHype)} className="stroke-text-primary" strokeWidth={1.5} strokeDasharray="5 3" />}
          {inSlot && (
            <g data-read>
              <line x1={x(readAt)} x2={x(readAt)} y1={TOP - 6} y2={y(0)} className="stroke-text-primary" strokeWidth={1} strokeDasharray="3 3" />
              {priceHype !== null && <circle cx={x(readAt)} cy={y(priceHype)} r={4} className="fill-series-1" />}
              <text x={Math.min(Math.max(x(readAt), gutter + 14), width - 18)} y={TOP - 10} textAnchor="middle" className="mono fill-text-primary text-[12px]">
                read
              </text>
            </g>
          )}
          <text x={gutter} y={height - 6} data-axis-label className="mono fill-text-secondary text-[12px]">
            {formatReadTime(startAt, "stamp").replace(" UTC", "")}
          </text>
          <text x={width} y={height - 6} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
            {formatReadTime(endAt, "stamp")}
          </text>
        </svg>
      )}
    </div>
  );
}
