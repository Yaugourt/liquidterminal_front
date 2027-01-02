"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct, formatUsdExact } from "@/lib/formatters/numberFormatting";
import { usePmHistory, type PmHistory, type PmHistoryPoint, type PmReserveRow } from "@/services/portfolio-margin";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { useMatchedReadState } from "../../../perpetuals/shared/read";
import { amountText, FALL_DAY, fallDays, inRange, unitsAxis, pctText, pricedSpan, RANGES, slotAt, slotsOf, type PmSlot, type RangeId } from "../model";
import { MultiLineChart, type ChartReference, type ChartSeries } from "./MultiLineChart";
import { PairedLines } from "./PairedLines";

export const EXPECTED = ["hypedexer"] as const;
export const pick = (answer: PmHistory) => answer.history;
export const isEmpty = (data: { points: readonly PmHistoryPoint[] }) => data.points.length === 0;
const RANGE_OPTIONS = RANGES.map(({ value, label }) => ({ value, label }));

/** About five day marks along the axis, whatever the number of samples. */
function dayMarks(slots: readonly PmSlot[]) {
  if (slots.length < 2) return [];
  const every = Math.max(1, Math.round(slots.length / 5));
  const marks: Array<{ index: number; label: string }> = [];
  for (let index = 0; index < slots.length; index += every) marks.push({ index, label: formatUtcDay(slots[index].t) });
  return marks;
}

/** One value a place of the axis; a sample that is missing breaks the line. */
const valuesOf = (slots: readonly PmSlot[], value: (point: PmHistoryPoint) => number | null) => slots.map(({ point }) => (point ? value(point) : null));

/** The head says how old the samples are, so a history read days ago is never taken for today's. */
export const asOf = (answer: PmHistory | null) => (answer?.history.readAt != null ? `history as of ${formatUtcDay(answer.history.readAt)}` : "history");

const when = (point: { t: number }) => `${formatUtcDay(point.t)}, ${new Date(point.t).toISOString().slice(11, 16)} UTC`;

/** What a place without a sample says, aloud and under the pointer; nothing past the end, when the range has just been cut. */
const missingLine = (slot: PmSlot | undefined) => (slot ? `${when(slot)}: no sample` : "");
const missingTip = (slot: PmSlot | undefined) =>
  slot ? (
    <>
      <TipTitle>{when(slot)}</TipTitle>
      <TipLine>No sample</TipLine>
    </>
  ) : null;

/** The head controls of a history panel: which reserve (when there is more than one) and the range. */
export function Controls({ reserves, token, onToken, range, onRange }: { reserves: readonly PmReserveRow[]; token: number; onToken: (token: number) => void; range: RangeId; onRange: (range: RangeId) => void }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {reserves.length > 1 && <PanelSelect label="Reserve" value={String(token)} onChange={(value) => onToken(Number(value))} options={reserves.map((row) => ({ value: String(row.token), label: row.name }))} />}
      <PanelSegment label="Range" options={RANGE_OPTIONS} value={range} onChange={onRange} />
    </span>
  );
}

/** One reserve's history, read for the token the panel shows (every 30 minutes, the back keeps it 30 minutes). */
export function useReserveHistory(token: number) {
  const hook = usePmHistory(token);
  return useMatchedReadState(hook, (answer) => answer.token === token);
}

/**
 * The borrow and supply rates and the utilization of a lent reserve over time, every 4 hours, with the kink of the rate
 * curve (80% in Hyperliquid's documentation) marked across. One reserve at a time; the list is the lent reserves of the
 * read.
 */
export function RatesPanel({ lent }: { lent: readonly PmReserveRow[] }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [range, setRange] = useState<RangeId>("30d");
  const token = chosen ?? lent[0]?.token ?? 0;
  const read = useReserveHistory(token);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const answer = read.data;
  const all = answer?.history.data?.points;
  const points = useMemo(() => (all ? inRange(all, range) : []), [all, range]);
  const slots = useMemo(() => slotsOf(points), [points]);
  const name = lent.find((row) => row.token === token)?.name ?? answer?.name ?? "";
  const kink = answer?.history.data?.kink ?? null;

  const utilization: ChartSeries[] = [{ id: "utilization", label: "Utilization", stroke: "stroke-series-1", values: valuesOf(slots, (point) => point.utilization) }];
  const rates: ChartSeries[] = [
    { id: "borrow", label: "Borrow rate", stroke: "stroke-text-primary", values: valuesOf(slots, (point) => point.borrowRate) },
    { id: "supply", label: "Supply rate", stroke: "stroke-border-strong", values: valuesOf(slots, (point) => point.supplyRate) },
  ];
  const references: ChartReference[] = kink === null ? [] : [{ value: kink, label: `Kink ${pctText(kink).replace(".0%", "%")}` }];
  const peak = points.reduce<PmHistoryPoint | null>((best, point) => (best === null || point.borrowRate > best.borrowRate ? point : best), null);

  return (
    <Panel
      id="pm-rates"
      title="Rates and utilization"
      suffix={asOf(answer)}
      controlWraps
      control={lent.length > 0 ? <Controls reserves={lent} token={token} onToken={setChosen} range={range} onRange={setRange} /> : undefined}
      capture={{ filename: `portfolio-margin-rates-${name.toLowerCase()}`, claim: peak && name ? `The ${name} borrow rate peaked at ${pctText(peak.borrowRate)} a year on ${formatUtcDay(peak.t)}.` : undefined }}
      legend={
        <Legend
          items={[
            { label: "Utilization", tone: "hip3" },
            { label: "Borrow rate", tone: "native" },
            { label: "Supply rate", tone: "muted" },
            { label: "Every 4 hours" },
            { label: "Rate curve: 5% + 4.75 × utilization above 80%" },
          ]}
        />
      }
      emptyLabel="No sample is kept for this reserve"
      skeleton="block"
      reserveHeight={380}
      {...state}
    >
      <ChartFill height={396}>
        {(room) => {
          // Two charts and their two names, on the height of the one beside them.
          const height = Math.floor((room - 56) / 2);
          return (
            <div className="min-w-0">
      <p className="mb-1 text-[12px] leading-4 text-text-secondary">Utilization</p>
      <MultiLineChart
        series={utilization}
        references={references}
        marks={dayMarks(slots)}
        height={height}
        formatValue={(value) => pctText(value).replace(".0%", "%")}
        label={`${name} utilization, every 4 hours`}
        describe={(index) => {
          const point = slots[index]?.point;
          return point ? `${when(point)}: utilization ${pctText(point.utilization)}, borrow ${pctText(point.borrowRate)}, supply ${pctText(point.supplyRate)}` : missingLine(slots[index]);
        }}
        tip={(index) => {
          const point = slots[index]?.point;
          if (!point) return missingTip(slots[index]);
          return (
            <>
              <TipTitle>{when(point)}</TipTitle>
              <TipLine>
                <TipFigure label="Utilization" value={pctText(point.utilization)} />
                <TipFigure label="Borrow rate" value={pctText(point.borrowRate)} />
                <TipFigure label="Supply rate" value={pctText(point.supplyRate)} />
              </TipLine>
            </>
          );
        }}
      />
      <p className="mb-1 mt-4 text-[12px] leading-4 text-text-secondary">Rates per year</p>
      <MultiLineChart
        series={rates}
        keepGutter
        marks={dayMarks(slots)}
        height={height}
        formatValue={(value) => pctText(value).replace(".0%", "%")}
        label={`${name} borrow and supply rates per year, every 4 hours`}
        describe={(index) => {
          const point = slots[index]?.point;
          return point ? `${when(point)}: utilization ${pctText(point.utilization)}, borrow ${pctText(point.borrowRate)}, supply ${pctText(point.supplyRate)}` : missingLine(slots[index]);
        }}
        tip={(index) => {
          const point = slots[index]?.point;
          if (!point) return missingTip(slots[index]);
          return (
            <>
              <TipTitle>{when(point)}</TipTitle>
              <TipLine>
                <TipFigure label="Utilization" value={pctText(point.utilization)} />
                <TipFigure label="Borrow rate" value={pctText(point.borrowRate)} />
                <TipFigure label="Supply rate" value={pctText(point.supplyRate)} />
              </TipLine>
            </>
          );
        }}
      />
            </div>
          );
        }}
      </ChartFill>
    </Panel>
  );
}

/**
 * What is supplied and borrowed in a reserve over time, in units of its token, with the global caps of Hyperliquid's
 * documentation marked across. Every reserve of the read can be chosen; a collateral reserve has no borrowed line and
 * no borrow cap.
 */
export function AmountsPanel({ reserves }: { reserves: readonly PmReserveRow[] }) {
  const phone = useIsPhone();
  // As tall as the two charts of the panel beside it, so the row has no empty half; a phone keeps the shorter one.
  const height = phone ? 240 : 396;
  const [chosen, setChosen] = useState<number | null>(null);
  const [range, setRange] = useState<RangeId>("30d");
  const token = chosen ?? reserves[0]?.token ?? 0;
  const read = useReserveHistory(token);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const answer = read.data;
  const all = answer?.history.data?.points;
  const points = useMemo(() => (all ? inRange(all, range) : []), [all, range]);
  const slots = useMemo(() => slotsOf(points), [points]);
  const name = reserves.find((row) => row.token === token)?.name ?? answer?.name ?? "";
  const lent = answer?.role === "lent";
  const caps = answer?.history.data?.caps ?? null;

  const series: ChartSeries[] = [
    { id: "supplied", label: "Supplied", stroke: "stroke-series-1", values: valuesOf(slots, (point) => point.supplied) },
    ...(lent ? [{ id: "borrowed", label: "Borrowed", stroke: "stroke-text-primary", values: valuesOf(slots, (point) => point.borrowed) }] : []),
  ];
  const short = (value: number) => unitsAxis(value);
  const references: ChartReference[] = [
    ...(caps?.supply != null ? [{ value: caps.supply, label: `Supply cap` }] : []),
    ...(caps?.borrow != null && lent ? [{ value: caps.borrow, label: `Borrow cap` }] : []),
  ];

  return (
    <Panel
      id="pm-amounts"
      title="Amounts and caps"
      suffix={asOf(answer)}
      controlWraps
      control={reserves.length > 0 ? <Controls reserves={reserves} token={token} onToken={setChosen} range={range} onRange={setRange} /> : undefined}
      capture={{ filename: `portfolio-margin-amounts-${name.toLowerCase()}` }}
      legend={
        <Legend
          items={[
            { label: "Supplied", tone: "hip3" },
            ...(lent ? [{ label: "Borrowed", tone: "native" as const }] : []),
            { label: `In ${name || "token"} units, every 4 hours` },
            ...(references.length > 0 ? [{ label: "Caps: global, from Hyperliquid's documentation" }] : []),
          ]}
        />
      }
      emptyLabel="No sample is kept for this reserve"
      skeleton="block"
      reserveHeight={height}
      {...state}
    >
      <ChartFill height={height}>
        {(room) => (
      <MultiLineChart
        series={series}
        references={references}
        marks={dayMarks(slots)}
        height={room}
        formatValue={short}
        label={`${name} supplied and borrowed, every 4 hours`}
        describe={(index) => {
          const point = slots[index]?.point;
          return point ? `${when(point)}: supplied ${amountText(point.supplied, name)}${lent ? `, borrowed ${amountText(point.borrowed, name)}` : ""}` : missingLine(slots[index]);
        }}
        tip={(index) => {
          const point = slots[index]?.point;
          if (!point) return missingTip(slots[index]);
          return (
            <>
              <TipTitle>{when(point)}</TipTitle>
              <TipLine>
                <TipFigure label="Supplied" value={amountText(point.supplied, name)} />
                {lent && <TipFigure label="Borrowed" value={amountText(point.borrowed, name)} />}
              </TipLine>
              {(caps?.supply != null || (lent && caps?.borrow != null)) && (
                <TipLine>
                  {caps?.supply != null && <TipFigure label="Supply cap" value={amountText(caps.supply, name)} />}
                  {lent && caps?.borrow != null && <TipFigure label="Borrow cap" value={amountText(caps.borrow, name)} />}
                </TipLine>
              )}
            </>
          );
        }}
      />
        )}
      </ChartFill>
    </Panel>
  );
}

const SIGNED = { decimals: 1, signed: true, fallback: "" } as const;
const priceText = (px: number) => formatUsdExact(px, 2);
/** "15.7M": the name of the token is in the label beside it. */
const unitsText = (units: number) => amountText(units, "").trim();

/**
 * What is supplied of a collateral token, in units, above the price of that token, on the same days: whether holders take
 * it back when its price falls. Units and not dollars, because the dollars fall with the price even when nobody moves.
 * The days the price lost 5% or more are shaded. The total falls the same way for a withdrawal, a sale or a liquidation:
 * the panel says so.
 */
export function SupplyAndPricePanel({ reserve }: { reserve: PmReserveRow }) {
  const phone = useIsPhone();
  const [range, setRange] = useState<RangeId>("all");
  const { token, name } = reserve;
  const read = useReserveHistory(token);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const answer = read.data;
  const all = answer?.history.data?.points;
  const points = useMemo(() => (all ? inRange(all, range) : []), [all, range]);
  const slots = useMemo(() => slotsOf(points), [points]);
  const readAt = answer?.history.readAt ?? 0;
  const falls = useMemo(() => fallDays(points, readAt), [points, readAt]);
  // The same days on the axis of the chart, where a missing sample has its place too.
  const bands = useMemo(() => falls.map((day) => ({ ...day, from: slotAt(slots, points[day.from].t), to: slotAt(slots, points[day.to].t) })), [falls, slots, points]);
  const span = useMemo(() => pricedSpan(points), [points]);
  const lower = falls.filter((day) => day.supplied < 0).length;
  const supplied = (units: number) => amountText(units, name);
  const line = (index: number) => {
    const point = slots[index]?.point;
    return point ? `${when(point)}: price ${point.oraclePx === null ? "not read" : priceText(point.oraclePx)}, supplied ${supplied(point.supplied)}` : missingLine(slots[index]);
  };

  return (
    <Panel
      id="pm-supply-price"
      title={`${name} supplied and its price`}
      suffix={asOf(answer)}
      controlWraps
      control={<PanelSegment label="Range" options={RANGE_OPTIONS} value={range} onChange={setRange} />}
      capture={{
        filename: `portfolio-margin-${name.toLowerCase()}-supplied-and-price`,
        claim: span && span.supplied !== null ? `From ${formatUtcDay(span.first.t)} to ${formatUtcDay(span.last.t)} the ${name} price moved ${formatPct(span.price, SIGNED)} and the ${name} supplied ${formatPct(span.supplied, SIGNED)}.` : undefined,
      }}
      figures={
        span && (
          <Figures>
            <Figure label={`${name} price`} value={formatPct(span.price, SIGNED)} sub={`${priceText(span.first.oraclePx)} to ${priceText(span.last.oraclePx)}`} />
            <Figure label={`${name} supplied`} value={formatPct(span.supplied, SIGNED)} sub={`${unitsText(span.first.supplied)} to ${unitsText(span.last.supplied)}`} />
            <Figure label={`Days ${name} fell ${pctText(FALL_DAY).replace(".0%", "%")} or more`} value={formatCount(falls.length)} sub={falls.length === 0 ? "in this range" : `supplied fell on ${formatCount(lower)} of them`} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: `Day the price fell ${pctText(FALL_DAY).replace(".0%", "%")} or more, last sample to last sample`, tone: "down" },
            { label: "Each scale runs from its own lowest to its highest value, not from zero" },
            { label: `A lower total can be ${name} taken back, sold or liquidated: it does not say which` },
            { label: "Every 4 hours" },
          ]}
        />
      }
      emptyLabel="No sample is kept for this reserve"
      skeleton="block"
      reserveHeight={318}
      {...state}
    >
      <ChartFill height={phone ? 300 : 318}>
        {(height) => (
      <PairedLines
        lines={[
          { id: "price", label: "Oracle price", stroke: "stroke-text-primary", values: valuesOf(slots, (point) => point.oraclePx), formatValue: (value) => `$${value}` },
          { id: "supplied", label: `${name} supplied, in units`, stroke: "stroke-series-1", values: valuesOf(slots, (point) => point.supplied), formatValue: unitsAxis },
        ]}
        bands={bands}
        marks={dayMarks(slots)}
        height={height}
        label={`${name} oracle price, and ${name} supplied in units, every 4 hours`}
        describe={line}
        tip={(index) => {
          const point = slots[index]?.point;
          if (!point) return missingTip(slots[index]);
          const day = bands.find((entry) => index > entry.from && index <= entry.to);
          return (
            <>
              <TipTitle>{when(point)}</TipTitle>
              <TipLine>
                <TipFigure label="Price" value={point.oraclePx === null ? "not read" : priceText(point.oraclePx)} />
                <TipFigure label="Supplied" value={supplied(point.supplied)} />
              </TipLine>
              {day && (
                <TipLine>
                  <TipFigure label={`${formatUtcDay(day.day)}, price`} value={formatPct(day.price, SIGNED)} />
                  <TipFigure label="supplied" value={formatPct(day.supplied, { ...SIGNED, decimals: 2 })} />
                </TipLine>
              )}
            </>
          );
        }}
      />
        )}
      </ChartFill>
    </Panel>
  );
}
