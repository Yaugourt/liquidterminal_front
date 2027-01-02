"use client";

import { useState } from "react";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { Figure, Figures } from "@/components/socle/Figure";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { DistributionSizeClass, DistributionSizes, TradersDistribution } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BAR_FLOOR, countText, pctText, SIZE_TEXT, usdText, vaultsMissing } from "../../shared/labels";
import { classesOf, neverTradedOf, neverTradedText, SIZE_BASES, type ClassShare, type SizeBase } from "../../shared/sizes";
import { Twin, useTwin } from "../../shared/Twin";
import { CHART_HEIGHT } from "../model";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.sizes;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionSizes) => data.classes.every((row) => row.accounts === 0);

type SizeRow = ClassShare<DistributionSizeClass>;

/** A share drawn on a 0 to 100% scale; under half a percent it is written and not drawn. */
const bar = (share: number | null, tone: "native" | "hip3") => ((share ?? 0) >= BAR_FLOOR ? <BarCell segments={[{ value: share ?? 0, tone }]} max={1} /> : null);

/**
 * The listed accounts in six classes named by their bounds, with the share of the accounts and the share of the value
 * side by side: a mirror, and in Tables the figures of each class. The tip gives the vaults among a class, as a count only.
 * A few wallets that never traded can hold a large part of the value listed: the legend says so, and the switch leaves them out.
 */
export function SizesPanel({ read, phone }: { read: DistributionRead; phone: boolean }) {
  const form = useTwin("chart");
  // Tables keep the figures alone: the drawing is what the chart is for.
  const plain = usePanelView() === "tables";
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.sizes ?? null;
  const data = block?.data ?? null;
  const never = data ? neverTradedOf(data.classes) : null;
  const [chosen, setChosen] = useState<SizeBase>("listed");
  const base = never ? chosen : "listed";
  const sized = data ? classesOf(data.classes, base) : null;
  // The API counts the vaults of a class, not which of them have traded: no count of them without the others.
  const vaults = data && base === "listed" && !vaultsMissing(block?.reasons ?? []) ? data.classes.reduce((sum, row) => sum + (row.vaults ?? 0), 0) : null;

  const smallest = sized?.rows.find((row) => row.key === "under1k") ?? null;
  const largest = sized?.rows.find((row) => row.key === "10mPlus") ?? null;

  const columns: DataTableColumn<SizeRow>[] = [
    { id: "class", header: phone ? "Value now" : "Account value now", width: phone ? "minmax(90px,1fr)" : "minmax(104px,1.1fr)", cell: (row) => SIZE_TEXT[row.key] },
    { id: "accounts", header: "Accounts", width: phone ? "54px" : "64px", numeric: true, cell: (row) => countText(row.accounts) },
    ...(phone || plain ? [] : [{ id: "accountBar", header: "Share of accounts, drawn", headerHidden: true, width: "minmax(64px,1.4fr)", cell: (row: SizeRow) => bar(row.accountShare, "native") }]),
    { id: "accountShare", header: "Of accounts", width: phone ? "68px" : "76px", numeric: true, cell: (row) => pctText(row.accountShare) },
    ...(phone ? [] : [{ id: "value", header: "Value", width: "72px", numeric: true, cell: (row: SizeRow) => usdText(row.value) }]),
    ...(phone || plain ? [] : [{ id: "valueBar", header: "Share of value, drawn", headerHidden: true, width: "minmax(64px,1.4fr)", cell: (row: SizeRow) => bar(row.valueShare, "hip3") }]),
    { id: "valueShare", header: "Of value", width: phone ? "52px" : "64px", numeric: true, cell: (row) => pctText(row.valueShare) },
  ];

  const tip = (row: SizeRow) => (
    <>
      <TipTitle>{SIZE_TEXT[row.key]}</TipTitle>
      <TipLine>
        <TipFigure label="Accounts" value={countText(row.accounts)} />
        <TipFigure label="Value" value={usdText(row.value)} />
        {base === "listed" && row.vaults !== null && <TipFigure label="Vaults among them" value={countText(row.vaults)} />}
        {base === "listed" && (row.neverTraded?.accounts ?? 0) > 0 && <TipFigure label="Never traded" value={`${countText(row.neverTraded?.accounts)}, ${usdText(row.neverTraded?.value)}`} />}
      </TipLine>
    </>
  );

  return (
    <Panel
      id="traders-distribution-sizes"
      title={form === "chart" ? "Who holds the money?" : "Accounts by size"}
      suffix="value now"
      control={never && <PanelSegment label="Accounts" options={SIZE_BASES} value={base} onChange={setChosen} />}
      controlWraps
      capture={{ filename: "traders-accounts-by-size" }}
      figures={
        smallest &&
        largest && (
          <Figures>
            <Figure label="Accounts under $1K" value={pctText(smallest.accountShare)} sub={`${pctText(smallest.valueShare)} of the value`} />
            <Figure label="Accounts of $10M or more" size="sm" value={pctText(largest.accountShare)} sub={`${pctText(largest.valueShare)} of the value`} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            ...(plain ? [] : [{ label: "Of accounts", tone: "native" as const }, { label: "Of value", tone: "hip3" as const }, { label: "One scale" }]),
            { label: "Value now, not at the start" },
            ...(never && data ? [{ label: base === "listed" ? neverTradedText(never, classesOf(data.classes, "listed").value) : `Without the ${countText(never.accounts)} accounts that never traded` }] : []),
            ...(base === "traded" ? [] : vaults !== null ? [{ label: `${countText(vaults)} vaults among them: what is deposited in them is in the depositors' accounts too` }] : [{ label: "Vault list not read" }]),
          ]}
        />
      }
      emptyLabel="No account is listed"
      skeletonSize={6}
      {...state}
    >
      {sized && (
        <Twin
          form={form}
          chart={
            <ChartFill height={CHART_HEIGHT}>
              {(height) => (
                <FlowBars
                  height={height}
                  rowHeight={32}
                  rows={sized.rows.map((row) => ({ id: row.key, sold: row.accountShare ?? 0, bought: row.valueShare ?? 0 }))}
                  caption={`Share of the ${base === "listed" ? "listed accounts" : "listed accounts that have traded"} and share of their value, by value now`}
                  name={(row) => SIZE_TEXT[row.id as DistributionSizeClass["key"]]}
                  words={{ name: "Value now", left: "Of accounts", right: "Of value", end: "Accounts" }}
                  tones={{ left: "bg-text-primary", right: "bg-series-1" }}
                  end={(row) => countText(sized.rows.find((c) => c.key === row.id)?.accounts)}
                  tip={(row) => {
                    const own = sized.rows.find((c) => c.key === row.id);
                    return own ? (
                      <>
                        {tip(own)}
                        <TipLine>
                          <TipFigure label="Of accounts" value={pctText(own.accountShare)} />
                          <TipFigure label="Of value" value={pctText(own.valueShare)} />
                        </TipLine>
                      </>
                    ) : null;
                  }}
                />
              )}
            </ChartFill>
          }
          table={<DataTable caption={`${base === "listed" ? "Listed accounts" : "Listed accounts that have traded"}, by their value now`} columns={columns} rows={sized.rows} rowId={(row) => row.key} rowHeight={32} rowTip={tip} />}
        />
      )}
    </Panel>
  );
}
