"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import type { SetRow } from "@/services/validators";
import { nameText } from "../shared/bits";
import { valueTicks } from "../shared/chart-frame";
import { amountAxis, countText, hypeText, STATUS_LABEL } from "../shared/format";
import { MINIMUM_OWN_HYPE } from "./charts-model";

const TOP = 12;
const FOOT = 24;
const GUTTER = 48;

const ownWords = (row: SetRow) => (row.ownHype === null ? "not read" : row.ownHype === 0 ? "none held" : hypeText(row.ownHype));

/**
 * The HYPE each validator delegates to itself, one column a validator in the order of the register, with the documented
 * minimum across. Under it, a column is another colour and keeps a stub, so a stake of nothing still shows; a stake not read
 * is hatched, never a zero. The arrow keys move the cursor.
 */
export function OwnStakeChart({ rows, height }: { rows: readonly SetRow[]; height: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const hatch = `own${useId().replace(/\W/g, "")}`;
  const right = Math.max(0, width - GUTTER);
  const base = height - FOOT;
  const slot = rows.length > 0 ? right / rows.length : 0;
  const every = Math.max(1, Math.ceil(24 / Math.max(slot, 1)));
  const high = Math.max(MINIMUM_OWN_HYPE * 2, ...rows.map((row) => row.ownHype ?? 0)) * 1.05;
  const ticks = valueTicks(0, high);
  const axis = amountAxis(ticks);
  const y = (value: number) => TOP + (base - TOP) * (1 - value / high);
  const point = (index: number, rect: DOMRect) => setAnchor({ key: String(index), index, x: rect.left + (index + 0.5) * slot, y: rect.top + y(rows[index].ownHype ?? 0) - 6 });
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
  const label = "HYPE each validator delegates to itself, one column a validator, largest stake first";
  const row = anchor ? rows[anchor.index] : undefined;
  return (
    <div ref={ref} data-chart="validators-own" role="group" aria-label={label} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
          <defs>
            <pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={6} strokeWidth={1} className="stroke-border-strong" />
            </pattern>
          </defs>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          {anchor && <rect x={anchor.index * slot} y={TOP} width={slot} height={base - TOP} fillOpacity={0.07} className="fill-text-primary" />}
          {rows.map((one, index) => {
            const x = index * slot + 1;
            const bar = Math.max(1, slot - 2);
            if (one.ownHype === null) return <rect key={one.validator.address} x={x} y={TOP} width={bar} height={base - TOP} fill={`url(#${hatch})`} opacity={0.6} />;
            const under = one.ownHype < MINIMUM_OWN_HYPE;
            const tall = Math.max(under ? 4 : 1.5, base - y(one.ownHype));
            return <rect key={one.validator.address} x={x} y={base - tall} width={bar} height={tall} className={under ? "fill-series-4" : one.status === "active" ? "fill-series-1" : "fill-series-5"} />;
          })}
          <line x1={0} x2={right} y1={y(MINIMUM_OWN_HYPE)} y2={y(MINIMUM_OWN_HYPE)} strokeDasharray="4 3" className="stroke-text-primary" />
          <text x={right} y={y(MINIMUM_OWN_HYPE) - 6} textAnchor="end" className="fill-text-primary stroke-surface text-[12px] [paint-order:stroke] [stroke-width:4px]">
            {`${countText(MINIMUM_OWN_HYPE)} minimum`}
          </text>
          {rows.map((one, index) => (index % every === 0 ? <text key={one.rank} x={(index + 0.5) * slot} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{one.rank}</text> : null))}
        </svg>
      )}
      <RowTipCard anchor={anchor}>
        {row && (
          <>
            <TipTitle>{`${row.rank}. ${nameText(row.validator)}`}</TipTitle>
            <TipLine>
              <TipFigure label="Own stake" value={ownWords(row)} />
              <TipFigure label="Total stake" value={hypeText(row.hype)} />
              <TipFigure label="Status" value={STATUS_LABEL[row.status]} />
            </TipLine>
          </>
        )}
      </RowTipCard>
    </div>
  );
}
