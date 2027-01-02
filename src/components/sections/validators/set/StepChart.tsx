"use client";

import { useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import type { SetRow } from "@/services/validators";
import { nameText } from "../shared/bits";
import { crossedAt } from "../shared/chart-bits";
import { hypeText, pctText } from "../shared/format";

const TOP = 10;
const FOOT = 24;
const GUTTER = 48;

type ActiveRow = SetRow & { share: number; cumulative: number };
export const isRanked = (row: SetRow): row is ActiveRow => row.share !== null && row.cumulative !== null;

/** One floating block a validator, largest first: each starts where the one before ends, up to the whole active stake. The two that pass one third and two thirds are in another colour. */
export function StepChart({ rows, height = 240 }: { rows: readonly ActiveRow[]; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const right = Math.max(0, width - GUTTER);
  const base = height - FOOT;
  const slot = rows.length > 0 ? right / rows.length : 0;
  const every = Math.max(1, Math.ceil(24 / Math.max(slot, 1)));
  const y = (share: number) => TOP + (base - TOP) * (1 - share);
  const point = (index: number, rect: DOMRect) => setAnchor({ key: String(index), index, x: rect.left + (index + 0.5) * slot, y: rect.top + y(rows[index].cumulative) - 6 });
  const at = (event: { clientX: number; currentTarget: HTMLElement }) => {
    if (slot <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    point(Math.min(rows.length - 1, Math.max(0, Math.floor((event.clientX - rect.left) / slot))), rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = anchor?.index ?? -1;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: rows.length - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined || rows.length === 0) return;
    event.preventDefault();
    point(Math.min(rows.length - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };
  const label = "Cumulative share of the active stake, one block a validator, largest first";
  const row = anchor && rows[anchor.index];
  return (
    <div ref={ref} data-chart="validators-steps" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{`${tick * 100}%`}</text>
            </g>
          ))}
          {anchor && <rect x={anchor.index * slot} y={TOP} width={slot} height={base - TOP} fillOpacity={0.07} className="fill-text-primary" />}
          {rows.map((one, index) => (
            <rect key={one.validator.address} x={index * slot + 1} y={y(one.cumulative)} width={Math.max(1, slot - 2)} height={Math.max(1.5, y(one.cumulative - one.share) - y(one.cumulative))} className={crossedAt(one.cumulative, one.cumulative - one.share) ? "fill-series-2" : "fill-series-1"} />
          ))}
          {[{ share: 1 / 3, text: "One third" }, { share: 2 / 3, text: "Two thirds" }].map((line) => (
            <g key={line.text}>
              <line x1={0} x2={right} y1={y(line.share)} y2={y(line.share)} strokeDasharray="4 3" className="stroke-text-secondary" />
              <text x={right} y={y(line.share) + 15} textAnchor="end" className="fill-text-primary stroke-surface text-[12px] [paint-order:stroke] [stroke-width:4px]">{line.text}</text>
            </g>
          ))}
          {rows.map((one, index) => (index % every === 0 ? <text key={one.rank} x={(index + 0.5) * slot} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{one.rank}</text> : null))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>
        {row && (
          <>
            <TipTitle>{`${row.rank}. ${nameText(row.validator)}`}</TipTitle>
            <TipLine>
              <TipFigure label="Stake" value={hypeText(row.hype)} />
              <TipFigure label="Share" value={pctText(row.share)} />
              <TipFigure label="Cumulative" value={pctText(row.cumulative)} />
            </TipLine>
          </>
        )}
      </RowTipCard>
    </div>
  );
}
