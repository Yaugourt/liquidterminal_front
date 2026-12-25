"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { DistributionConcentration, DistributionMeasure, FileWindow, TradersDistribution } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, pctText, WINDOW_SHORT } from "../../shared/labels";
import { topText, WINDOW_OPTIONS } from "../model";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.concentration;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionConcentration) => data.value.population === 0;

type Measure = "value" | "volume" | "gains" | "losses";
interface TopRow {
  top: number;
  shares: Record<Measure, { share: number | null; population: number }>;
}

/**
 * How few listed accounts hold the value, the volume, the gains and the losses: the fewest that hold half, then the share
 * of the largest 10 to 10,000. A rank that reaches the accounts of a measure is a dash: all of them hold all of it.
 */
export function ConcentrationPanel({ read, window, onWindow, phone }: { read: DistributionRead; window: FileWindow; onWindow: (window: FileWindow) => void; phone: boolean }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.concentration.data ?? null;
  const w = data?.windows[window] ?? null;
  const short = WINDOW_SHORT[window];
  const measures: Record<Measure, DistributionMeasure> | null = data && w ? { value: data.value, volume: w.volume, gains: w.gains, losses: w.losses } : null;
  const rows: TopRow[] = measures
    ? data!.value.tops.map((entry, i) => ({
        top: entry.top,
        shares: Object.fromEntries((Object.keys(measures) as Measure[]).map((m) => [m, { share: measures[m].tops[i]?.share ?? null, population: measures[m].population }])) as TopRow["shares"],
      }))
    : [];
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
      title="Concentration"
      suffix={`share held by the largest, ${short}`}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={onWindow} />}
      capture={{ filename: "traders-concentration" }}
      figures={
        measures && (
          <Figures>
            {half("Half of the value", measures.value, "listed with value")}
            {half(`Half of the volume, ${short}`, measures.volume, "that traded")}
            {half(`Half of the gains, ${short}`, measures.gains, "in gain")}
            {half(`Half of the losses, ${short}`, measures.losses, "in loss")}
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Of the accounts listed, not of the market" }, { label: "Value: now; others: over the window" }]} />}
      door={{ label: "Leaderboard", href: "/traders/leaderboard" }}
      emptyLabel="No account is listed"
      skeletonSize={4}
      {...state}
    >
      {measures && <DataTable caption="Share held by the largest listed accounts" columns={columns} rows={rows} rowId={(row) => `${row.top}`} rowHeight={32} />}
    </Panel>
  );
}
