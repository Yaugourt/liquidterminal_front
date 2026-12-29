"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatReadTime, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatMarketPrice, formatPct } from "@/lib/formatters/numberFormatting";
import type { PerpGap } from "@/services/spot/perp-gap";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { TimeLines } from "../../../perpetuals/shared/checkup/TimeLines";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { bpFigure, gapBounds, gapHours, gapSummary, PERP_GAP_EMPTY, PERP_GAP_MIN_HOURS, type GapHour } from "./model";

const EXPECTED = ["hypedexer", "hyperliquid"] as const;
/** Only mounted when the back has the route, so the block is there once the answer is. */
const pick = (answer: PerpGap) => answer.block!;
const HOUR_MS = 3_600_000;

const hourText = (at: number) => `${formatUtcDay(at)}, ${new Date(at).getUTCHours().toString().padStart(2, "0")}:00 UTC`;
const tick = (bp: number) => `${bp > 0 ? "+" : ""}${Number(bp.toFixed(1))} bp`;

/** Is spot cheaper than the perp, and is that usual? One asset at a time, the closes of each hour of 7 days. */
export function PerpGapPanel({ read }: { read: ReadState<PerpGap> }) {
  const phone = useIsPhone();
  const [chosen, setChosen] = useState("BTC");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.block ?? null;
  const data = block?.data ?? null;
  const nothing = block ? PERP_GAP_EMPTY[block.reasons[0]] : undefined;
  const pairs = data?.pairs ?? [];
  const pair = pairs.find((entry) => entry.id === chosen) ?? pairs[0] ?? null;
  const hours = pair ? gapHours(pair) : [];
  const summary = gapSummary(hours);
  const few = data !== null && summary === null;
  const bounds = gapBounds(hours);
  const held = (hour: GapHour) => hour.bp < bounds.low || hour.bp > bounds.high;
  const heldCount = hours.filter(held).length;
  const points = hours.map((hour) => ({ at: hour.at, value: Math.min(bounds.high, Math.max(bounds.low, hour.bp)), running: held(hour) }));
  const cheaper = summary ? formatPct(summary.cheaper, { decimals: 0, fallback: "" }) : "";

  return (
    <Panel
      id="spot-perp-gap"
      title="Spot against perp"
      suffix="is spot cheaper?"
      control={pairs.length > 1 && pair ? <PanelSegment label="Asset" options={pairs.map((entry) => ({ value: entry.id, label: entry.id }))} value={pair.id} onChange={setChosen} /> : undefined}
      capture={{ filename: "spot-against-perp", claim: summary && pair ? `${pair.token} spot was under the ${pair.id} perp ${cheaper} of ${formatCount(summary.hours)} hours, middle gap ${bpFigure(summary.median)}.` : undefined }}
      figures={
        summary &&
        pair && (
          <Figures>
            <Figure label={`${pair.token} against the ${pair.id} perp`} value={bpFigure(summary.latest.bp)} sub={hourText(summary.latest.at + HOUR_MS)} />
            <Figure label="Middle hour" value={bpFigure(summary.median)} sub={`of ${formatCount(summary.hours)} hours`} />
            <Figure label="Spot cheaper" value={cheaper} sub="of the hours" />
            <Figure label="Range" value={`${bpFigure(summary.min).replace(" bp", "")} to ${bpFigure(summary.max).replace(" bp", "")}`} sub="bp, lowest and highest" />
          </Figures>
        )
      }
      legend={
        summary && (
          <Legend
            items={[
              { label: "Spot close over perp close, less 1. Under 0: spot is cheaper", tone: "hip3" },
              { label: "A point is one UTC hour, 7 days. 100 bp is 1%" },
              { label: "Funding and fees are not counted" },
              { label: "Spot candles: nothing missing here (Hyperliquid keeps the last 5,000 hours, about 208 days)", captureHide: true },
              ...(heldCount > 0 ? [{ label: `Ring: ${formatCount(heldCount)} ${heldCount === 1 ? "hour" : "hours"} past the scale, held at its edge` }] : []),
            ]}
          />
        )
      }
      skeleton="block"
      reserveHeight={330}
      {...state}
      status={nothing || few ? "empty" : state.status}
      emptyLabel={nothing ?? (few ? `Fewer than ${PERP_GAP_MIN_HOURS} hours read so far` : undefined)}
    >
      {summary && pair && (
        <TimeLines
          lines={[{ id: "gap", stroke: "stroke-series-1", fill: "fill-series-1", points, joinWithin: HOUR_MS }]}
          stops={hours.map((hour) => hour.at)}
          axis={tick}
          height={phone ? 230 : 190}
          label={`Gap between ${pair.token} spot and the ${pair.id} perp, by hour`}
          describe={(index) => `${hourText(hours[index].at)}: ${bpFigure(hours[index].bp)}`}
          tip={(index) => {
            const hour = hours[index];
            return (
              <>
                <TipTitle>{`Hour from ${formatReadTime(hour.at, "stamp")}`}</TipTitle>
                <TipLine>
                  <TipFigure label="Gap" value={bpFigure(hour.bp)} />
                </TipLine>
                <TipLine>
                  <TipFigure label="Spot" value={formatMarketPrice(hour.spot)} />
                  <TipFigure label="Perp" value={formatMarketPrice(hour.perp)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
