"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { BuilderCodesConcentration, BuilderCodesConcentrationMeasure, BuilderCodesOverview, Reasoned } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { RankCurve, type CurveLine } from "../../shared/charts/RankCurve";
import { Key } from "../../shared/Key";
import { reasonText } from "../../shared/labels";
import type { BuilderCodesRead } from "../read";

const pick = (answer: BuilderCodesOverview) => answer.concentration;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: BuilderCodesConcentration) => data.volume === null && data.builderFees === null;
const isPartial = (data: BuilderCodesConcentration) => data.volume === null || data.builderFees === null;

export interface TierRow {
  id: string;
  label: string;
  volume: Reasoned | null;
  builderFees: Reasoned | null;
}

export const share = (figure: Reasoned | null) => (figure === null ? <NoData reason={reasonText("BUILDER_CODES_RANKING_NOT_READ")} /> : figure.value === null ? <NoData reason={reasonText(figure.reason)} /> : pctText(figure.value));

/** The label of a tier, honest about a ranking shorter than the tier (fewer builders than the tier counts). */
const tierLabel = (top: number, count: number) => (top === 1 ? "Largest" : count < top ? `Top ${top} (${count} listed)` : `Top ${top}`);

export function rowsOf(data: BuilderCodesConcentration): TierRow[] {
  const base: BuilderCodesConcentrationMeasure | null = data.volume ?? data.builderFees;
  if (!base) return [];
  const tiers = base.tiers.map((tier, index) => ({
    id: `top-${tier.top}`,
    label: tierLabel(tier.top, tier.count),
    volume: data.volume?.tiers[index]?.share ?? null,
    builderFees: data.builderFees?.tiers[index]?.share ?? null,
  }));
  const last = base.tiers[base.tiers.length - 1];
  return [...tiers, { id: "others", label: last ? `Past the ${last.count} largest` : "Others", volume: data.volume?.others ?? null, builderFees: data.builderFees?.others ?? null }];
}

/** The ranks the table gives: a dot on the lines. */
const TIER_DOTS = [1, 3, 10, 100];

/** The running shares the answer carries, the fees first. None when the ranking and the total were read apart, or from an older answer. */
function linesOf(data: BuilderCodesConcentration | null): CurveLine[] {
  const fees = data?.builderFees?.running;
  const volume = data?.volume?.running;
  return [
    ...(fees ? [{ key: "fees", name: "Builder fees", stroke: "stroke-series-1", dot: "fill-series-1", values: fees }] : []),
    ...(volume ? [{ key: "volume", name: "Volume", stroke: "stroke-series-4", dot: "fill-series-4", values: volume }] : []),
  ].filter((line) => line.values.length > 1);
}

/**
 * How much of the last 30 days the largest builders hold: each measure on its own ranking (the builders with the most
 * volume for the volume column, the builders with the most fees for the fees column), against the 30 day total read in
 * the same minute. Shares only: the totals are in the windows table. A line rank after rank, or the table of the tiers:
 * the line where both could stand.
 */
export function ConcentrationPanel({ read }: { read: BuilderCodesRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty, isPartial });
  const data = read.data?.concentration.data ?? null;
  const rows = useMemo(() => (data ? rowsOf(data) : []), [data]);
  const top10 = data?.volume?.tiers.find((tier) => tier.top === 10)?.share ?? null;
  const top10Fees = data?.builderFees?.tiers.find((tier) => tier.top === 10)?.share ?? null;
  const lines = useMemo(() => linesOf(data), [data]);
  const view = usePanelView();
  const phone = useIsPhone();
  const drawn = lines.length > 0 && view !== "tables";
  const columns: DataTableColumn<TierRow>[] = [
    { id: "tier", header: "Builders", width: "minmax(0,1fr)", cell: (row) => row.label },
    { id: "volume", header: "Volume", width: "minmax(112px,auto)", numeric: true, cell: (row) => share(row.volume) },
    { id: "fees", header: "Builder fees", width: "minmax(96px,auto)", numeric: true, cell: (row) => share(row.builderFees) },
  ];
  const claim = top10Fees?.value != null ? `The ten builders with the most fees hold ${pctText(top10Fees.value)} of builder fees over 30 days.` : undefined;

  return (
    <Panel
      id="builder-codes-concentration"
      title="How many apps make most of the money?"
      suffix="last 30 days"
      capture={{ filename: "builder-codes-concentration", claim }}
      figures={
        data && (
          <Figures>
            <Figure label="Top 10 hold" value={share(top10)} sub="of the volume" />
            <Figure label="Top 10 hold" value={share(top10Fees)} sub="of the builder fees" />
          </Figures>
        )
      }
      legend={
        drawn ? (
          <>
            {lines.map((line) => (
              <Key key={line.key} swatch={line.key === "fees" ? "bg-series-1" : "bg-series-4"}>
                {line.name}
              </Key>
            ))}
            <Legend
              items={[
              { label: `The ${Math.max(...lines.map((line) => line.values.length))} largest, each measure in its own order` },
              { label: "Shares of the 30 day total" },
              ]}
            />
          </>
        ) : (
          <Legend items={[{ label: "Each column ranks builders by its own measure" }, { label: "Shares of the 30 day total" }]} />
        )
      }
      emptyLabel="No ranking was read"
      skeletonSize={5}
      {...state}
    >
      {drawn ? (
        <ChartFill height={phone ? 240 : 320}>
          {(height) => (
            <RankCurve
              lines={lines}
              dots={TIER_DOTS}
              height={height}
              label="Share of the last 30 days held by the largest builders, rank after rank"
              tip={(rank) => (
                <>
                  <TipTitle>{rank === 1 ? "The largest app" : `The ${rank} largest apps`}</TipTitle>
                  <TipLine>
                    {lines.map((line) => (
                      <TipFigure key={line.key} label={line.name} value={line.values[rank - 1] === undefined ? "not listed" : pctText(line.values[rank - 1])} />
                    ))}
                  </TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      ) : (
        <DataTable caption="Share of the last 30 days held by the largest builders" columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={32} captureRows={5} />
      )}
    </Panel>
  );
}
