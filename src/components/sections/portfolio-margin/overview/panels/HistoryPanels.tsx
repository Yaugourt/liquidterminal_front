"use client";

import { useMemo, useState } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { usePmHistory, type PmHistory, type PmHistoryPoint, type PmReserveRow } from "@/services/portfolio-margin";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { useMatchedReadState } from "../../../perpetuals/shared/read";
import { amountText, inRange, unitsAxis, pctText, RANGES, type RangeId } from "../model";
import { MultiLineChart, type ChartReference, type ChartSeries } from "./MultiLineChart";

const EXPECTED = ["hypedexer"] as const;
const pick = (answer: PmHistory) => answer.history;
const isEmpty = (data: { points: readonly PmHistoryPoint[] }) => data.points.length === 0;
const RANGE_OPTIONS = RANGES.map(({ value, label }) => ({ value, label }));

/** About five day marks along the axis, whatever the number of samples. */
function dayMarks(points: readonly PmHistoryPoint[]) {
  if (points.length < 2) return [];
  const every = Math.max(1, Math.round(points.length / 5));
  const marks: Array<{ index: number; label: string }> = [];
  for (let index = 0; index < points.length; index += every) marks.push({ index, label: formatUtcDay(points[index].t) });
  return marks;
}

/** The head says how old the samples are, so a history read days ago is never taken for today's. */
const asOf = (answer: PmHistory | null) => (answer?.history.readAt != null ? `history as of ${formatUtcDay(answer.history.readAt)}` : "history");

const when = (point: PmHistoryPoint) => `${formatUtcDay(point.t)}, ${new Date(point.t).toISOString().slice(11, 16)} UTC`;

/** The head controls of a history panel: which reserve (when there is more than one) and the range. */
function Controls({ reserves, token, onToken, range, onRange }: { reserves: readonly PmReserveRow[]; token: number; onToken: (token: number) => void; range: RangeId; onRange: (range: RangeId) => void }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {reserves.length > 1 && <PanelSelect label="Reserve" value={String(token)} onChange={(value) => onToken(Number(value))} options={reserves.map((row) => ({ value: String(row.token), label: row.name }))} />}
      <PanelSegment label="Range" options={RANGE_OPTIONS} value={range} onChange={onRange} />
    </span>
  );
}

/** One reserve's history, read for the token the panel shows (every 5 minutes, the back keeps it 5 minutes). */
function useReserveHistory(token: number) {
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
  const name = lent.find((row) => row.token === token)?.name ?? answer?.name ?? "";
  const kink = answer?.history.data?.kink ?? null;

  const utilization: ChartSeries[] = [{ id: "utilization", label: "Utilization", stroke: "stroke-series-1", values: points.map((point) => point.utilization) }];
  const rates: ChartSeries[] = [
    { id: "borrow", label: "Borrow rate", stroke: "stroke-text-primary", values: points.map((point) => point.borrowRate) },
    { id: "supply", label: "Supply rate", stroke: "stroke-border-strong", values: points.map((point) => point.supplyRate) },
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
      <p className="mb-1 text-[12px] leading-4 text-text-secondary">Utilization</p>
      <MultiLineChart
        series={utilization}
        references={references}
        marks={dayMarks(points)}
        height={170}
        formatValue={(value) => pctText(value).replace(".0%", "%")}
        label={`${name} utilization, every 4 hours`}
        describe={(index) => {
          const point = points[index];
          return point ? `${when(point)}: utilization ${pctText(point.utilization)}, borrow ${pctText(point.borrowRate)}, supply ${pctText(point.supplyRate)}` : "";
        }}
        tip={(index) => {
          const point = points[index];
          if (!point) return null;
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
        marks={dayMarks(points)}
        height={170}
        formatValue={(value) => pctText(value).replace(".0%", "%")}
        label={`${name} borrow and supply rates per year, every 4 hours`}
        describe={(index) => {
          const point = points[index];
          return point ? `${when(point)}: utilization ${pctText(point.utilization)}, borrow ${pctText(point.borrowRate)}, supply ${pctText(point.supplyRate)}` : "";
        }}
        tip={(index) => {
          const point = points[index];
          if (!point) return null;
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
  const name = reserves.find((row) => row.token === token)?.name ?? answer?.name ?? "";
  const lent = answer?.role === "lent";
  const caps = answer?.history.data?.caps ?? null;

  const series: ChartSeries[] = [
    { id: "supplied", label: "Supplied", stroke: "stroke-series-1", values: points.map((point) => point.supplied) },
    ...(lent ? [{ id: "borrowed", label: "Borrowed", stroke: "stroke-text-primary", values: points.map((point) => point.borrowed) }] : []),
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
      <MultiLineChart
        series={series}
        references={references}
        marks={dayMarks(points)}
        height={height}
        formatValue={short}
        label={`${name} supplied and borrowed, every 4 hours`}
        describe={(index) => {
          const point = points[index];
          return point ? `${when(point)}: supplied ${amountText(point.supplied, name)}${lent ? `, borrowed ${amountText(point.borrowed, name)}` : ""}` : "";
        }}
        tip={(index) => {
          const point = points[index];
          if (!point) return null;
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
    </Panel>
  );
}
