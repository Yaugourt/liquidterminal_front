"use client";

import { useState, type KeyboardEvent } from "react";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { CalibrationData } from "@/services/hip4/calibration";
import { bandText, cameTrueShare, firm, percentText, questionsText } from "../calibration";

const TOP = 26;
const BOTTOM = 72;
const GUTTER = 44;
const RIGHT = 8;
/** The width of one character of a 12 px mono label. */
const CHAR = 7.4;

/**
 * Each band of odds is one point: its mean odds across, the share of its questions that came true up. On the dashed
 * diagonal the odds were right. A band under the floor is an open ring. Under the axis, the questions of each band.
 */
export function CalibrationPlot({ data, height = 280 }: { data: CalibrationData; height?: number }) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);

  const { buckets } = data;
  const span = Math.max(1, width - GUTTER - RIGHT);
  const plot = height - TOP - BOTTOM;
  const x = (odds: number) => GUTTER + odds * span;
  const y = (share: number) => TOP + (1 - share) * plot;
  const band = span / Math.max(1, buckets.length);
  // Counts too wide for their band are written on two lines, one band out of two on each.
  const stagger = Math.max(...buckets.map((bucket) => formatCount(bucket.questions).length)) * CHAR + 4 > band;
  const every = span >= 520 ? 0.1 : 0.2;
  const marks = Array.from({ length: Math.round(1 / every) + 1 }, (_, i) => i * every);

  const show = (index: number, rect: DOMRect) => {
    const bucket = buckets[index];
    if (!bucket) return;
    const share = cameTrueShare(bucket);
    setAnchor({ key: String(index), index, x: rect.left + x((bucket.from + bucket.to) / 2), y: rect.top + y(share ?? 0.5) - 8 });
  };
  const point = (clientX: number, rect: DOMRect) => show(Math.min(buckets.length - 1, Math.max(0, Math.floor((clientX - rect.left - GUTTER) / (band || 1)))), rect);
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const current = anchor?.index ?? -1;
    const next = event.key === "ArrowLeft" ? current - 1 : event.key === "ArrowRight" ? current + 1 : null;
    if (next === null) return;
    event.preventDefault();
    show(Math.min(buckets.length - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };

  const tipped = anchor ? buckets[anchor.index] : null;
  const label = "Odds of Yes one hour before the close against the share of questions that came true";

  return (
    <div
      ref={boxRef}
      data-chart="calibration"
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Arrow keys move from one band of odds to the next.`}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={(event) => point(event.clientX, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => point(event.clientX, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onKeyDown={onKey}
      onBlur={() => setAnchor(null)}
    >
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          <text x={0} y={12} data-axis-label className="fill-text-secondary text-[12px]">
            Came true
          </text>
          {[0, 0.25, 0.5, 0.75, 1].map((share) => (
            <g key={share}>
              <line x1={GUTTER} x2={GUTTER + span} y1={y(share)} y2={y(share)} className={share === 0 ? "stroke-border-strong" : "stroke-border-subtle"} strokeWidth={1} />
              <text x={GUTTER - 8} y={y(share) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
                {percentText(share)}
              </text>
            </g>
          ))}
          {anchor && <rect x={x(buckets[anchor.index]?.from ?? 0)} y={TOP} width={band} height={plot} className="fill-text-primary" fillOpacity={0.06} />}
          <line data-diagonal x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} className="stroke-text-secondary" strokeWidth={1} strokeDasharray="4 4" />
          {marks.map((odds) => (
            <g key={odds}>
              <line x1={x(odds)} x2={x(odds)} y1={y(0)} y2={y(0) + 4} className="stroke-border-strong" strokeWidth={1} />
              <text x={Math.min(x(odds), GUTTER + span - 14)} y={y(0) + 17} textAnchor="middle" data-axis-label className="mono fill-text-secondary text-[12px]">
                {percentText(odds)}
              </text>
            </g>
          ))}
          {buckets.map((bucket, index) => (
            <text key={bucket.from} data-count x={x((bucket.from + bucket.to) / 2)} y={y(0) + 34 + (stagger && index % 2 === 1 ? 14 : 0)} textAnchor="middle" className="mono fill-text-primary text-[12px]">
              {formatCount(bucket.questions)}
            </text>
          ))}
          <text x={0} y={y(0) + 34} data-axis-label className="fill-text-tertiary text-[12px]">
            n
          </text>
          <text x={GUTTER + span / 2} y={height - 6} textAnchor="middle" data-axis-label className="fill-text-secondary text-[12px]">
            Odds of Yes, 1 h before the close
          </text>
          {buckets.map((bucket) => {
            const share = cameTrueShare(bucket);
            if (share === null || bucket.meanOdds === null) return null;
            const whole = firm(bucket, data);
            return <circle key={bucket.from} data-point={whole ? "firm" : "thin"} cx={x(bucket.meanOdds)} cy={y(share)} r={whole ? 6 : 4.5} strokeWidth={2} className={whole ? "fill-series-1 stroke-surface" : "fill-surface stroke-series-1"} />;
          })}
        </svg>
      )}
      <RowTipCard anchor={anchor}>
        {tipped && (
          <>
            <TipTitle>{`Odds of ${bandText(tipped)}`}</TipTitle>
            {tipped.questions === 0 ? (
              <TipLine>No question in this band</TipLine>
            ) : (
              <>
                <TipLine>
                  <TipFigure label="Came true" value={`${formatCount(tipped.cameTrue)} of ${formatCount(tipped.questions)}`} />
                  <TipFigure label="Share" value={percentText(cameTrueShare(tipped) ?? 0)} />
                </TipLine>
                <TipLine>
                  <TipFigure label="Mean odds" value={percentText(tipped.meanOdds ?? 0)} />
                </TipLine>
                {!firm(tipped, data) && <TipLine>{`Under ${questionsText(data.minPerPoint)}: not a firm point`}</TipLine>}
              </>
            )}
          </>
        )}
      </RowTipCard>
    </div>
  );
}
