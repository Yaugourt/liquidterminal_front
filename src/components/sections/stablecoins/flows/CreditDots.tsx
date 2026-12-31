"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { CreditRow } from "@/services/stable";
import { placeMarks, timeMarks } from "../shared/chart-frame";
import { amountAxis, exactUsdText, pointText, shareText, sizeText } from "../shared/format";
import { INK } from "../shared/ink";

const TOP = 10;
const FOOT = 24;
const REACH = 24;

/** The marks of a scale of powers of ten: 1, 2 and 5 of each, inside `low..high`. */
const logTicks = (low: number, high: number) =>
  Array.from({ length: Math.ceil(Math.log10(high)) - Math.floor(Math.log10(low)) + 1 }, (_, i) => 10 ** (Math.floor(Math.log10(low)) + i))
    .flatMap((power) => [power, 2 * power, 5 * power])
    .filter((tick) => tick >= low && tick <= high);

/**
 * Each large credit of the window as a dot: the time across, the amount up on a scale of powers of ten, the linked contract
 * in its own colour. The arrow keys go from credit to credit in time.
 */
export function CreditDots({ rows, from, to, floorUsd, height = 260 }: { rows: readonly CreditRow[]; from: number; to: number; floorUsd: number; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number; byKeyboard?: boolean }) | null>(null);
  const sorted = [...rows].sort((a, b) => a.at - b.at);
  const low = floorUsd;
  const high = Math.max(floorUsd * 10, ...sorted.map((row) => row.usd * 1.15));
  const ticks = logTicks(low, high);
  // One unit for each mark: $100K, $1M.
  const axis = (tick: number) => amountAxis([tick])(tick);
  const gutter = Math.max(44, ...ticks.map((tick) => axis(tick).length * 7.4 + 10));
  const right = Math.max(0, width - gutter);
  const base = height - FOOT;
  const x = (at: number) => 6 + ((at - from) / (to - from || 1)) * Math.max(0, right - 12);
  const y = (usd: number) => TOP + (base - TOP - 5) * (1 - (Math.log10(usd) - Math.log10(low)) / (Math.log10(high) - Math.log10(low)));

  const show = (index: number, rect: DOMRect, byKeyboard = false) => {
    const row = sorted[index];
    setAnchor({ key: String(index), index, byKeyboard, x: rect.left + x(row.at), y: rect.top + y(row.usd) - 8 });
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const [px, py] = [event.clientX - rect.left, event.clientY - rect.top];
    let best = -1;
    let reach = REACH;
    sorted.forEach((row, index) => {
      const distance = Math.hypot(x(row.at) - px, y(row.usd) - py);
      if (distance < reach) [best, reach] = [index, distance];
    });
    if (best < 0) return setAnchor(null);
    show(best, rect);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const now = anchor?.index ?? sorted.length - 1;
    const next = { ArrowLeft: now - (anchor ? 1 : 0), ArrowRight: now + (anchor ? 1 : 0), Home: 0, End: sorted.length - 1 }[event.key];
    if (next === undefined || sorted.length === 0) return;
    event.preventDefault();
    show(Math.min(sorted.length - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect(), true);
  };

  const row = anchor ? sorted[anchor.index] : undefined;
  const words = row && (
    <>
      <TipTitle>{pointText(row.at, to)}</TipTitle>
      <TipLine>
        <TipFigure label="Credited" value={exactUsdText(row.usd)} />
        <TipFigure label="Of the window" value={shareText(row.shareOfWindow)} />
      </TipLine>
      <TipLine>
        <TipFigure label={row.linkedContract ? "To the linked contract" : "To"} value={truncateAddress(row.address)} />
      </TipLine>
    </>
  );
  const label = `The credits of ${sizeText(floorUsd)} or more by time and amount`;
  return (
    <div ref={ref} data-chart="stable-credit-dots" role="group" aria-label={`${label}. Arrow keys move from one credit to the next.`} tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={move} onPointerDown={move} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={0} x2={right} y1={y(tick)} y2={y(tick)} strokeWidth={1} className="stroke-border-subtle" />
              <text x={width} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary text-[12px]">{axis(tick)}</text>
            </g>
          ))}
          <line x1={0} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-border-strong" />
          {sorted.map((one) => (
            <circle key={`${one.at}-${one.address}-${one.usd}`} cx={x(one.at)} cy={y(one.usd)} r={4} strokeWidth={1} className={`${one.linkedContract ? INK.amber.fill : INK.blue.fill} stroke-surface`} />
          ))}
          {row && <circle cx={x(row.at)} cy={y(row.usd)} r={6.5} fill="none" strokeWidth={1.5} className="stroke-text-primary" />}
          {placeMarks(timeMarks(from, to, right).map((mark) => ({ x: x(mark.at), text: mark.text })), 0, right).map((mark) => (
            <text key={mark.x} x={mark.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{mark.text}</text>
          ))}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {anchor?.byKeyboard ? words : null}
      </span>
      <RowTipCard anchor={anchor}>{words}</RowTipCard>
    </div>
  );
}
