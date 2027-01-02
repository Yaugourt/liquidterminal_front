"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { DistributionConcentration, DistributionMeasure, FileWindow, TradersDistribution } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { CurveChart, type Curve } from "../../shared/charts/CurveChart";
import { countText, pctText, WINDOW_SHORT } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { CHART_HEIGHT, concentrationPoints, topText, valueMeasure, WINDOW_OPTIONS } from "../model";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.concentration;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionConcentration) => data.value.population === 0;

type Measure = "value" | "volume" | "gains" | "losses";
interface TopRow {
  top: number;
  shares: Record<Measure, { share: number | null; population: number }>;
}

const LINES: ReadonlyArray<{ id: Measure; name: string; ink: Curve["ink"] }> = [
  { id: "value", name: "Value", ink: "white" },
  { id: "volume", name: "Volume", ink: "blue" },
  { id: "gains", name: "Gains", ink: "indigo" },
  { id: "losses", name: "Losses", ink: "amber" },
];
const RANKS = [10, 100, 1_000, 10_000];
const X_AXIS = { from: 10, to: 10_000, log: true, name: "The largest accounts, by rank", ticks: RANKS.map((at) => ({ at, text: countText(at) })) };
const Y_AXIS = { from: 0, to: 1, name: "Share held", ticks: [0, 0.25, 0.5, 0.75, 1].map((at) => ({ at, text: `${at * 100}%` })) };

/**
 * How few listed accounts hold the value, the volume, the gains and the losses: the fewest that hold half, then the share
 * of the largest 10 to 10,000, as four curves and in Tables as figures. A rank that reaches the accounts of a measure is a dash: all of them hold all of it.
 * The volume, the gains and the losses are of accounts that traded, so the value is too: a few wallets that never traded can
 * hold a large part of the value listed, and the figure of all the listed accounts is given beside.
 */
export function ConcentrationPanel({ read, window, onWindow, phone }: { read: DistributionRead; window: FileWindow; onWindow: (window: FileWindow) => void; phone: boolean }) {
  const form = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.concentration.data ?? null;
  const w = data?.windows[window] ?? null;
  const short = WINDOW_SHORT[window];
  const held = data ? valueMeasure(data) : null;
  const measures: Record<Measure, DistributionMeasure> | null = held && w ? { value: held.measure, volume: w.volume, gains: w.gains, losses: w.losses } : null;
  const rows: TopRow[] = measures
    ? measures.value.tops.map((entry, i) => ({
        top: entry.top,
        shares: Object.fromEntries((Object.keys(measures) as Measure[]).map((m) => [m, { share: measures[m].tops[i]?.share ?? null, population: measures[m].population }])) as TopRow["shares"],
      }))
    : [];
  const curves = useMemo((): Curve[] => {
    const own = data?.windows[window];
    if (!data || !own) return [];
    const all = { value: valueMeasure(data).measure, volume: own.volume, gains: own.gains, losses: own.losses };
    return LINES.map(({ id, name, ink }) => ({ id, name, ink, dots: true, points: concentrationPoints(all[id]) }));
  }, [data, window]);
  const shareCell = (row: TopRow, m: Measure) => (row.shares[m].share === null ? <NoData reason={`The largest ${countText(row.top)} reach all ${countText(row.shares[m].population)} accounts`} /> : pctText(row.shares[m].share));

  const columns: DataTableColumn<TopRow>[] = [
    { id: "top", header: "Largest", width: phone ? "68px" : "minmax(96px,1.2fr)", cell: (row) => topText(row.top, phone) },
    { id: "value", header: phone ? "Value" : "Value now", width: phone ? "minmax(46px,1fr)" : "minmax(52px,1fr)", numeric: true, cell: (row) => shareCell(row, "value") },
    { id: "volume", header: "Volume", width: phone ? "minmax(46px,1fr)" : "minmax(52px,1fr)", numeric: true, cell: (row) => shareCell(row, "volume") },
    { id: "gains", header: "Gains", width: phone ? "minmax(46px,1fr)" : "minmax(52px,1fr)", numeric: true, cell: (row) => shareCell(row, "gains") },
    { id: "losses", header: "Losses", width: phone ? "minmax(46px,1fr)" : "minmax(52px,1fr)", numeric: true, cell: (row) => shareCell(row, "losses") },
  ];
  const half = (label: string, m: DistributionMeasure | undefined, of: string) => (
    <Figure label={label} size="sm" value={m?.half != null ? countText(m.half) : <NoData reason="Nothing to hold in this window" />} sub={m ? `of ${countText(m.population)} ${of}` : undefined} />
  );

  return (
    <Panel
      id="traders-distribution-concentration"
      title={form === "chart" ? "How few accounts make most of it?" : "Concentration"}
      suffix={`by rank, ${short}`}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={onWindow} />}
      controlWraps
      capture={{ filename: "traders-concentration" }}
      figures={
        measures && (
          <Figures>
            {half("Half the value", measures.value, "worth over $0")}
            {half("Half the volume", measures.volume, "that traded")}
            {half("Half the gains", measures.gains, "in gain")}
            {half("Half the losses", measures.losses, "in loss")}
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Of the accounts listed, not of the market" }, { label: "Value: now; others: over the window" }, ...(held?.traded && data?.value.half != null ? [{ label: `Value: accounts that have traded. Of all the listed ones, ${countText(data.value.half)} hold half of it` }] : [])]} />}
      door={{ label: "Leaderboard", href: "/traders/leaderboard" }}
      emptyLabel="No account is listed"
      skeletonSize={4}
      {...state}
    >
      {measures && (
        <Twin
          form={form}
          chart={
            <ChartFill height={CHART_HEIGHT}>
              {(height) => (
                <CurveChart
                  curves={curves}
                  x={X_AXIS}
                  y={Y_AXIS}
                  height={height}
                  stops={rows.map((row) => row.top)}
                  label={`Share of the value, the volume, the gains and the losses held by the largest listed accounts, ${short}`}
                  describe={(index) => `${topText(rows[index].top)}: ${LINES.map(({ id, name }) => `${name.toLowerCase()} ${pctText(rows[index].shares[id].share)}`).join(", ")}`}
                  tip={(index) => (
                    <>
                      <TipTitle>{topText(rows[index].top)}</TipTitle>
                      <TipLine>
                        {LINES.map(({ id, name }) => (
                          <TipFigure key={id} label={name} value={shareCell(rows[index], id)} />
                        ))}
                      </TipLine>
                    </>
                  )}
                />
              )}
            </ChartFill>
          }
          table={<DataTable caption="Share held by the largest listed accounts" columns={columns} rows={rows} rowId={(row) => `${row.top}`} rowHeight={32} />}
        />
      )}
    </Panel>
  );
}
