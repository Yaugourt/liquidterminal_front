"use client";

import { FlowBars } from "@/components/socle/charts/FlowBars";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Figure, Figures } from "@/components/socle/Figure";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { DistributionSizeClass, DistributionSizes, TradersDistribution } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BAR_FLOOR, countText, pctText, SIZE_TEXT, usdText, vaultsMissing } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { CHART_HEIGHT } from "../model";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.sizes;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionSizes) => data.classes.every((row) => row.accounts === 0);

/** A share drawn on a 0 to 100% scale; under half a percent it is written and not drawn. */
const bar = (share: number | null, tone: "native" | "hip3") => ((share ?? 0) >= BAR_FLOOR ? <BarCell segments={[{ value: share ?? 0, tone }]} max={1} /> : null);

/**
 * The listed accounts in six classes named by their bounds, with the share of the accounts and the share of the value
 * side by side: a mirror, and in Tables the figures of each class. The tip gives the vaults among a class, as a count only.
 */
export function SizesPanel({ read, phone }: { read: DistributionRead; phone: boolean }) {
  const form = useTwin("chart");
  // Tables keep the figures alone: the drawing is what the chart is for.
  const plain = usePanelView() === "tables";
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.sizes ?? null;
  const data = block?.data ?? null;
  const vaults = data && !vaultsMissing(block?.reasons ?? []) ? data.classes.reduce((sum, row) => sum + (row.vaults ?? 0), 0) : null;

  const smallest = data?.classes.find((row) => row.key === "under1k") ?? null;
  const largest = data?.classes.find((row) => row.key === "10mPlus") ?? null;

  const columns: DataTableColumn<DistributionSizeClass>[] = [
    { id: "class", header: phone ? "Value now" : "Account value now", width: phone ? "minmax(90px,1fr)" : "minmax(104px,1.1fr)", cell: (row) => SIZE_TEXT[row.key] },
    { id: "accounts", header: "Accounts", width: phone ? "54px" : "64px", numeric: true, cell: (row) => countText(row.accounts) },
    ...(phone || plain ? [] : [{ id: "accountBar", header: "Share of accounts, drawn", headerHidden: true, width: "minmax(64px,1.4fr)", cell: (row: DistributionSizeClass) => bar(row.accountShare, "native") }]),
    { id: "accountShare", header: "Of accounts", width: phone ? "68px" : "76px", numeric: true, cell: (row) => pctText(row.accountShare) },
    ...(phone ? [] : [{ id: "value", header: "Value", width: "72px", numeric: true, cell: (row: DistributionSizeClass) => usdText(row.value) }]),
    ...(phone || plain ? [] : [{ id: "valueBar", header: "Share of value, drawn", headerHidden: true, width: "minmax(64px,1.4fr)", cell: (row: DistributionSizeClass) => bar(row.valueShare, "hip3") }]),
    { id: "valueShare", header: "Of value", width: phone ? "52px" : "64px", numeric: true, cell: (row) => pctText(row.valueShare) },
  ];

  const tip = (row: DistributionSizeClass) => (
    <>
      <TipTitle>{SIZE_TEXT[row.key]}</TipTitle>
      <TipLine>
        <TipFigure label="Accounts" value={countText(row.accounts)} />
        <TipFigure label="Value" value={usdText(row.value)} />
        {row.vaults !== null && <TipFigure label="Vaults among them" value={countText(row.vaults)} />}
      </TipLine>
    </>
  );

  return (
    <Panel
      id="traders-distribution-sizes"
      title={form === "chart" ? "Who holds the money?" : "Accounts by size"}
      suffix="value now"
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
            ...(vaults !== null ? [{ label: `${countText(vaults)} vaults among them` }] : [{ label: "Vault list not read" }]),
          ]}
        />
      }
      emptyLabel="No account is listed"
      skeletonSize={6}
      {...state}
    >
      {data && (
        <Twin
          form={form}
          chart={
            <ChartFill height={CHART_HEIGHT}>
              {(height) => (
                <FlowBars
                  height={height}
                  rowHeight={32}
                  rows={data.classes.map((row) => ({ id: row.key, sold: row.accountShare ?? 0, bought: row.valueShare ?? 0 }))}
                  caption="Share of the listed accounts and share of their value, by value now"
                  name={(row) => SIZE_TEXT[row.id as DistributionSizeClass["key"]]}
                  words={{ name: "Value now", left: "Of accounts", right: "Of value", end: "Accounts" }}
                  tones={{ left: "bg-text-primary", right: "bg-series-1" }}
                  end={(row) => countText(data.classes.find((c) => c.key === row.id)?.accounts)}
                  tip={(row) => {
                    const own = data.classes.find((c) => c.key === row.id);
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
          table={<DataTable caption="Listed accounts by their value now" columns={columns} rows={data.classes} rowId={(row) => row.key} rowHeight={32} rowTip={tip} />}
        />
      )}
    </Panel>
  );
}
