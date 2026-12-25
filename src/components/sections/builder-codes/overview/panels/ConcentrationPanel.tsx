"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { BuilderCodesConcentration, BuilderCodesConcentrationMeasure, BuilderCodesOverview, Reasoned } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { reasonText } from "../../shared/labels";
import type { BuilderCodesRead } from "../read";

const pick = (answer: BuilderCodesOverview) => answer.concentration;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: BuilderCodesConcentration) => data.volume === null && data.builderFees === null;
const isPartial = (data: BuilderCodesConcentration) => data.volume === null || data.builderFees === null;

interface TierRow {
  id: string;
  label: string;
  volume: Reasoned | null;
  builderFees: Reasoned | null;
}

const share = (figure: Reasoned | null) => (figure === null ? <NoData reason={reasonText("BUILDER_CODES_RANKING_NOT_READ")} /> : figure.value === null ? <NoData reason={reasonText(figure.reason)} /> : pctText(figure.value));

/** The label of a tier, honest about a ranking shorter than the tier (fewer builders than the tier counts). */
const tierLabel = (top: number, count: number) => (top === 1 ? "Largest" : count < top ? `Top ${top} (${count} listed)` : `Top ${top}`);

function rowsOf(data: BuilderCodesConcentration): TierRow[] {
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

/**
 * How much of the last 30 days the largest builders hold: each measure on its own ranking (the builders with the most
 * volume for the volume column, the builders with the most fees for the fees column), against the 30 day total read in
 * the same minute. Shares only: the totals are in the windows table.
 */
export function ConcentrationPanel({ read }: { read: BuilderCodesRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty, isPartial });
  const data = read.data?.concentration.data ?? null;
  const rows = useMemo(() => (data ? rowsOf(data) : []), [data]);
  const top10 = data?.volume?.tiers.find((tier) => tier.top === 10)?.share ?? null;
  const columns: DataTableColumn<TierRow>[] = [
    { id: "tier", header: "Builders", width: "minmax(0,1fr)", cell: (row) => row.label },
    { id: "volume", header: "Volume, buyer side", width: "minmax(112px,auto)", numeric: true, cell: (row) => share(row.volume) },
    { id: "fees", header: "Builder fees", width: "minmax(96px,auto)", numeric: true, cell: (row) => share(row.builderFees) },
  ];
  const claim = top10?.value != null ? `The ten largest builders hold ${pctText(top10.value)} of builder volume over 30 days.` : undefined;

  return (
    <Panel
      id="builder-codes-concentration"
      title="Concentration"
      suffix="last 30 days"
      capture={{ filename: "builder-codes-concentration", claim }}
      figures={
        data && (
          <Figures>
            <Figure label="Top 10 hold" value={top10 === null ? <NoData reason={reasonText("BUILDER_CODES_RANKING_NOT_READ")} /> : top10.value === null ? <NoData reason={reasonText(top10.reason)} /> : pctText(top10.value)} sub="of the volume, buyer side" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Each column ranks builders by its own measure" }, { label: "Shares of the 30 day total" }]} />}
      emptyLabel="No ranking was read"
      skeletonSize={5}
      {...state}
    >
      <DataTable caption="Share of the last 30 days held by the largest builders" columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={32} captureRows={5} />
    </Panel>
  );
}
