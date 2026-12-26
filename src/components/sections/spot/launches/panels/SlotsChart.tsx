"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { RowTipCard, type TipAnchor } from "@/components/socle/RowTip";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotSlot } from "@/services/spot";
import { hypeAmount } from "../../shared/labels";

interface SlotsChartProps {
  /** The slots in time order, the open one last. */
  rows: readonly SpotSlot[];
  /** The slot after the open one, as the rule gives it; null when the rule cannot be applied. */
  next: { startAt: number; startHype: number } | null;
  floorHype: number;
  /** The price of the open slot and when it was read; null once it is sold. */
  now: { at: number; price: number } | null;
  label: string;
  /** What the tip says about a slot; `rows.length` is the expected one. */
  tip: (index: number) => ReactNode;
  height: number;
}

const TOP = 24;
const BOTTOM = 24;
/** The width of one character of a 12 px mono label, and the room kept between a label and the plot. */
const CHAR = 7.3;
const GUTTER_PAD = 10;
const MIN_LABEL_GAP = 64;

interface Label {
  key: string;
  text: string;
  x: number;
  y: number;
  anchor: "middle" | "end";
}

const box = (label: Label) => {
  const width = label.text.length * CHAR;
  const left = label.anchor === "middle" ? label.x - width / 2 : label.x - width;
  return { left, right: left + width, top: label.y - 11, bottom: label.y + 3 };
};
/** The labels that can be written without one over another, the last given first: a name left out is in the tip. */
function unmixed(labels: readonly Label[]): Label[] {
  const kept: Label[] = [];
  for (const label of [...labels].reverse()) {
    const a = box(label);
    if (kept.every((other) => ((b) => a.right + 4 <= b.left || b.right + 4 <= a.left || a.bottom <= b.top || b.bottom <= a.top)(box(other)))) kept.push(label);
  }
  return kept;
}

/**
 * The slots on one time axis: each is a line falling from its start price. A sold one stops at a dot, the price paid; one
 * with no sale is dashed down to the floor (flat when it starts there); the open one is cyan up to the price at the read;
 * the next one is expected. A sale that does not fit the rule is a ring alone: no start price is computed for it. The
 * prices are written left of the plot and the days under it; a token's name is written above the start of its slot only
 * where the slot is wide enough. The tip follows the pointer by slot and the arrow keys walk the slots.
 * To move into the kit with the chart of the HIP-3 auctions.
 */
export function SlotsChart({ rows, next, floorHype, now, label, tip, height }: SlotsChartProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);

  const open = rows[rows.length - 1];
  const spans = [...rows.map((row) => ({ startAt: row.startAt, endAt: row.endAt, price: row.startHype ?? row.sale?.paidHype ?? floorHype })), ...(next && open ? [{ startAt: next.startAt, endAt: next.startAt + (open.endAt - open.startAt), price: next.startHype }] : [])];
  const first = spans[0]?.startAt ?? 0;
  const last = spans[spans.length - 1]?.endAt ?? 1;
  const highest = Math.max(floorHype * 1.5, ...spans.map((span) => span.price), ...rows.map((row) => row.sale?.paidHype ?? 0));
  const low = floorHype * 0.9;
  const high = highest * 1.04;
  const plot = height - TOP - BOTTOM;
  const y = (price: number) => TOP + plot * (1 - (price - low) / (high - low));
  // A round price too close to the floor would be written over it.
  const ticks = niceTicks(floorHype, high, 4).filter((tick) => tick <= high && y(floorHype) - y(tick) > 18);
  const gutter = Math.ceil(Math.max(...[floorHype, ...ticks].map((tick) => formatCount(tick).length)) * CHAR) + GUTTER_PAD;
  const span = Math.max(1, width - gutter);
  const x = (time: number) => gutter + ((time - first) / (last - first)) * span;
  const step = spans.length > 0 ? span / spans.length : 0;
  const every = step > 0 ? Math.max(1, Math.ceil(MIN_LABEL_GAP / step)) : 1;

  const names: Label[] = rows.flatMap((row) => {
    const name = row.sale?.token?.name;
    if (!row.sale || name === undefined || name.length * CHAR > step - 4) return [];
    return [{ key: String(row.startAt), text: name, x: x(row.startAt) + step / 2, y: y(Math.max(row.startHype ?? 0, row.sale.paidHype)) - 8, anchor: "middle" as const }];
  });
  if (next) names.push({ key: "next", text: `expected ${hypeAmount(next.startHype)}`, x: width, y: y(next.startHype) - 8, anchor: "end" });
  const written = unmixed(names);

  const show = (index: number, clientY: number, rect: DOMRect) => {
    const slot = spans[index];
    if (!slot) return;
    setAnchor({ key: String(slot.startAt), index, x: rect.left + x((slot.startAt + slot.endAt) / 2), y: Math.max(clientY > 0 ? clientY - 24 : rect.top + y(slot.price), rect.top + 4) });
  };
  const indexAt = (clientX: number, rect: DOMRect) => Math.min(spans.length - 1, Math.max(0, Math.floor(((clientX - rect.left - gutter) / span) * spans.length)));
  const point = (clientX: number, clientY: number, rect: DOMRect) => show(indexAt(clientX, rect), clientY, rect);
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return setAnchor(null);
    const end = spans.length - 1;
    const current = anchor?.index ?? rows.length - 1;
    const to = event.key === "ArrowLeft" ? current - (anchor ? 1 : 0) : event.key === "ArrowRight" ? current + (anchor ? 1 : 0) : event.key === "Home" ? 0 : event.key === "End" ? end : null;
    if (to === null) return;
    event.preventDefault();
    show(Math.min(end, Math.max(0, to)), 0, event.currentTarget.getBoundingClientRect());
  };

  return (
    <div
      ref={boxRef}
      data-chart="spot-slots"
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Arrow keys move from one slot to the next.`}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={(event) => point(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerDown={(event) => point(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
      onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)}
      onKeyDown={onKey}
      onBlur={() => setAnchor(null)}
    >
      {width > 0 && rows.length > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          {ticks.map((tick) => (
            <line key={tick} x1={gutter} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
          ))}
          <line x1={gutter} x2={width} y1={y(floorHype)} y2={y(floorHype)} className="stroke-border-strong" strokeWidth={1} strokeDasharray="3 3" />
          <rect data-plot x={gutter} y={TOP} width={Math.max(0, width - gutter)} height={plot} fill="none" pointerEvents="none" />
          {anchor && spans[anchor.index] && <rect x={x(spans[anchor.index].startAt)} y={TOP} width={step} height={plot} className="fill-text-primary" fillOpacity={0.06} />}
          {spans.map((slot) => (
            <line key={`g${slot.startAt}`} x1={x(slot.startAt)} x2={x(slot.startAt)} y1={TOP} y2={TOP + plot} className="stroke-border-subtle" strokeWidth={1} />
          ))}
          {rows.map((row, index) => {
            const x0 = x(row.startAt);
            const live = index === rows.length - 1 && row.sale === null;
            if (row.sale) {
              const sx = x(row.sale.at);
              const sy = y(row.sale.paidHype);
              return (
                <g key={row.startAt} data-slot={row.offRule ? "off" : "sold"}>
                  {row.startHype !== null && <line x1={x0} y1={y(row.startHype)} x2={sx} y2={sy} strokeWidth={1.5} className="stroke-text-primary" />}
                  <circle data-dot cx={sx} cy={sy} r={3.5} strokeWidth={1.5} className={row.offRule ? "fill-surface stroke-text-primary" : "fill-text-primary"} />
                </g>
              );
            }
            if (row.startHype === null) return null;
            if (live && now) {
              const nx = x(Math.min(Math.max(now.at, row.startAt), row.endAt));
              return (
                <g key={row.startAt} data-slot="open">
                  <line x1={x0} y1={y(row.startHype)} x2={nx} y2={y(now.price)} strokeWidth={1.5} className="stroke-brand" />
                  <line x1={nx} y1={y(now.price)} x2={x(row.endAt)} y2={y(floorHype)} strokeWidth={1.5} strokeDasharray="3 3" className="stroke-text-tertiary" />
                  <circle data-dot cx={nx} cy={y(now.price)} r={4.5} className="fill-brand" />
                </g>
              );
            }
            return <line key={row.startAt} data-slot="none" x1={x0} y1={y(row.startHype)} x2={x(row.endAt)} y2={y(floorHype)} strokeWidth={1.5} strokeDasharray="3 3" className="stroke-text-tertiary" />;
          })}
          {next && open && <line data-slot="next" x1={x(next.startAt)} y1={y(next.startHype)} x2={width} y2={y(floorHype)} strokeWidth={1.5} strokeDasharray="6 4" className="stroke-text-tertiary" />}
          <line x1={gutter} x2={width} y1={TOP + plot} y2={TOP + plot} className="stroke-border-strong" strokeWidth={1} />
          {written.map((mark) => (
            <text key={mark.key} data-axis-label x={mark.x} y={mark.y} textAnchor={mark.anchor} className="mono fill-text-primary stroke-surface text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:4px]">
              {mark.text}
            </text>
          ))}
          {[floorHype, ...ticks].map((tick) => (
            <text key={tick} x={gutter - GUTTER_PAD + 4} y={y(tick) + 4} textAnchor="end" data-axis-label className="mono fill-text-secondary text-[12px]">
              {formatCount(tick)}
            </text>
          ))}
          {spans.map((slot, index) => {
            if ((spans.length - 1 - index) % every !== 0) return null;
            const px = x(slot.startAt);
            return (
              <g key={`x${slot.startAt}`}>
                <line x1={px} x2={px} y1={TOP + plot} y2={TOP + plot + 4} className="stroke-border-strong" strokeWidth={1} />
                <text x={Math.min(Math.max(px, gutter + 22), width - 22)} y={height - 6} textAnchor="middle" data-axis-label className="mono fill-text-secondary text-[12px]">
                  {formatUtcDay(slot.startAt)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <RowTipCard anchor={anchor}>{anchor ? tip(anchor.index) : null}</RowTipCard>
    </div>
  );
}
