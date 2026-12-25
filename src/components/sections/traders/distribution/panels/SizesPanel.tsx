"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { DistributionSizeClass, DistributionSizes, TradersDistribution } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BAR_FLOOR, countText, pctText, SIZE_TEXT, usdText, vaultsMissing } from "../../shared/labels";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.sizes;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionSizes) => data.classes.every((row) => row.accounts === 0);

/** A share drawn on a 0 to 100% scale; under half a percent it is written and not drawn. */
const bar = (share: number | null, tone: "native" | "hip3") => ((share ?? 0) >= BAR_FLOOR ? <BarCell segments={[{ value: share ?? 0, tone }]} max={1} /> : null);

/**
 * The listed accounts in six classes named by their bounds, with the share of the accounts and the share of the value
 * side by side. The tip gives the vaults among a class, as a count only.
 */
export function SizesPanel({ read, phone }: { read: DistributionRead; phone: boolean }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.sizes ?? null;
  const data = block?.data ?? null;
  const vaults = data && !vaultsMissing(block?.reasons ?? []) ? data.classes.reduce((sum, row) => sum + (row.vaults ?? 0), 0) : null;

  const columns: DataTableColumn<DistributionSizeClass>[] = [
    { id: "class", header: phone ? "Value now" : "Account value now", width: phone ? "minmax(90px,1fr)" : "minmax(104px,1.1fr)", cell: (row) => SIZE_TEXT[row.key] },
    { id: "accounts", header: "Accounts", width: phone ? "54px" : "64px", numeric: true, cell: (row) => countText(row.accounts) },
    ...(phone ? [] : [{ id: "accountBar", header: "Share of accounts, drawn", headerHidden: true, width: "minmax(64px,1.4fr)", cell: (row: DistributionSizeClass) => bar(row.accountShare, "native") }]),
    { id: "accountShare", header: "Of accounts", width: phone ? "68px" : "76px", numeric: true, cell: (row) => pctText(row.accountShare) },
    ...(phone ? [] : [{ id: "value", header: "Value", width: "72px", numeric: true, cell: (row: DistributionSizeClass) => usdText(row.value) }]),
    ...(phone ? [] : [{ id: "valueBar", header: "Share of value, drawn", headerHidden: true, width: "minmax(64px,1.4fr)", cell: (row: DistributionSizeClass) => bar(row.valueShare, "hip3") }]),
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
      title="Accounts by size"
      suffix="value now"
      capture={{ filename: "traders-accounts-by-size" }}
      legend={
        <Legend
          items={[
            { label: "Of accounts", tone: "native" },
            { label: "Of value", tone: "hip3" },
            { label: "Each 0 to 100%" },
            { label: "Value now, not at the start" },
            ...(vaults !== null ? [{ label: `${countText(vaults)} vaults among them` }] : [{ label: "Vault list not read" }]),
          ]}
        />
      }
      emptyLabel="No account is listed"
      skeletonSize={6}
      {...state}
    >
      {data && <DataTable caption="Listed accounts by their value now" columns={columns} rows={data.classes} rowId={(row) => row.key} rowHeight={32} rowTip={tip} />}
    </Panel>
  );
}
