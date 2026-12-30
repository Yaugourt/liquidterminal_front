"use client";

import { useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import type { UserGlance } from "@/services/vaults";
import { Fig, Figs, ReadNotes, Val } from "../shared/bits";
import { countText, plural, shareText } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";

type Curve = readonly (readonly [number, number])[];
const HEIGHT = 340;
const TOP = 12;
const FOOT = 42;
const GUTTER = 44;
const SHARES = [0, 0.25, 0.5, 0.75, 1];

/** How many of the largest vaults it takes to hold a share of the value. */
export const vaultsFor = (curve: Curve, share: number): number | null => curve.find(([, held]) => held >= share)?.[0] ?? null;

/** The share of the value the n largest vaults hold, n on a log scale: the steeper the start, the fewer hands. */
function ConcentrationCurve({ curve, height }: { curve: Curve; height: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [anchor, setAnchor] = useState<(TipAnchor & { index: number }) | null>(null);
  const right = width - GUTTER;
  const base = height - FOOT;
  const most = Math.max(10, curve[curve.length - 1][0]);
  const x = (rank: number) => 4 + (Math.log10(rank) / Math.log10(most)) * (right - 8);
  const y = (share: number) => TOP + (base - TOP) * (1 - share);
  const line = `M${curve.map(([rank, share]) => `${x(rank).toFixed(1)},${y(share).toFixed(1)}`).join("L")}`;
  const ranks = [1, 10, 100, 1_000, 10_000].filter((rank) => rank <= most);
  const point = (index: number, rect: DOMRect, clientY?: number) => setAnchor({ key: String(index), index, x: rect.left + x(curve[index][0]), y: clientY === undefined ? rect.top + y(curve[index][1]) : Math.max(rect.top + 4, clientY - 20) });
  const at = (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    if (right <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left;
    point(curve.reduce((best, [rank], i) => (Math.abs(x(rank) - px) < Math.abs(x(curve[best][0]) - px) ? i : best), 0), rect, event.clientY);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = anchor?.index ?? -1;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: curve.length - 1 }[event.key];
    if (event.key === "Escape") return setAnchor(null);
    if (next === undefined) return;
    event.preventDefault();
    point(Math.min(curve.length - 1, Math.max(0, next)), event.currentTarget.getBoundingClientRect());
  };
  const cursor = anchor && anchor.index < curve.length ? curve[anchor.index] : null;
  return (
    <div ref={ref} data-chart="vault-concentration" role="group" aria-label="Share of the value held by the largest vaults. Arrow keys move along the curve" tabIndex={0} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]" onPointerMove={at} onPointerDown={at} onPointerLeave={(event) => event.pointerType === "mouse" && setAnchor(null)} onBlur={() => setAnchor(null)} onKeyDown={onKey}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block text-[12px]">
          {SHARES.map((share) => (
            <g key={share}>
              <line x1={0} x2={right} y1={y(share)} y2={y(share)} strokeWidth={1} className={share === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={width} y={y(share) + 4} textAnchor="end" className="mono fill-text-secondary">{`${share * 100}%`}</text>
            </g>
          ))}
          {ranks.map((rank) => (
            <g key={rank}>
              <line x1={x(rank)} x2={x(rank)} y1={TOP} y2={base} strokeWidth={1} className="stroke-border-subtle" />
              <text x={Math.max(x(rank), 6)} y={base + 16} textAnchor="middle" className="mono fill-text-secondary">{countText(rank)}</text>
            </g>
          ))}
          <text x={right} y={height - 6} textAnchor="end" className="fill-text-secondary">Number of vaults, the largest first, log scale</text>
          <path d={`${line}L${x(curve[curve.length - 1][0]).toFixed(1)},${y(0)}L${x(curve[0][0]).toFixed(1)},${y(0)}Z`} fillOpacity={0.12} className="fill-series-1" />
          <path d={line} fill="none" strokeWidth={1.75} strokeLinejoin="round" className="stroke-series-1" />
          {cursor && (
            <g>
              <line x1={x(cursor[0])} x2={x(cursor[0])} y1={TOP} y2={base} strokeWidth={1} className="stroke-border-strong" />
              <circle cx={x(cursor[0])} cy={y(cursor[1])} r={3.5} strokeWidth={1.5} className="fill-series-1 stroke-surface" />
            </g>
          )}
        </svg>
      )}
      <RowTipCard anchor={anchor}>
        {cursor && (
          <>
            <TipTitle>{cursor[0] === 1 ? "The largest vault" : `The ${countText(cursor[0])} largest`}</TipTitle>
            <TipLine>
              <TipFigure label="Share of the value" value={shareText(cursor[1])} />
            </TipLine>
          </>
        )}
      </RowTipCard>
    </div>
  );
}

/** How few vaults hold the money. */
export function ConcentrationPanel({ block, state }: PanelOf<UserGlance>) {
  const d = block?.data ?? null;
  const curve = d?.concentration ?? [];
  const drawn = curve.length > 1;
  const half = vaultsFor(curve, 0.5);
  return (
    <Panel
      id="user-vaults-concentration"
      title="How few vaults hold the money?"
      suffix="open vaults"
      {...state}
      status={d && !drawn ? "empty" : state.status}
      emptyLabel="The service does not give the curve yet"
      skeleton="block"
      reserveHeight={HEIGHT}
      figures={
        d &&
        drawn && (
          <Figs>
            {half !== null && <Fig lead label="Half of the value" value={plural(half, "vault")} sub={`at most, of ${countText(d.open)}`} />}
            <Fig label="Top 10" value={<Val text={shareText(d.topTen.share)} reason="No value" />} />
            <Fig label="Top 100" value={<Val text={shareText(d.topHundred.share)} reason="No value" />} />
          </Figs>
        )
      }
      legend={
        drawn && (
          <>
            <Key>Share of the value held by the largest open user vaults. HLP is left out</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {drawn && <ChartFill height={HEIGHT}>{(height) => <ConcentrationCurve curve={curve} height={height} />}</ChartFill>}
    </Panel>
  );
}
