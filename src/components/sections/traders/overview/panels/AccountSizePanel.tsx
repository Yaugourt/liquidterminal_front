"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { SizeClass, TradersAccountSize, TradersOverview } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BAR_FLOOR, countText, pctText, SIZE_TEXT, usdText } from "../../shared/labels";
import type { TradersRead } from "../read";

const pick = (answer: TradersOverview) => answer.accountSize;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: TradersAccountSize) => data.listed === 0;

/**
 * The listed accounts by their value now (not their value when they started): the share of the value each class holds
 * and how many accounts it has. A share under half a percent is written and not drawn.
 */
export function AccountSizePanel({ read }: { read: TradersRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.accountSize.data ?? null;
  const total = data?.valueListed ?? 0;
  const share = (row: SizeClass) => (total > 0 ? row.value / total : null);
  const top = data?.classes.filter((row) => row.min >= 1_000_000) ?? [];
  const topAccounts = top.reduce((sum, row) => sum + row.accounts, 0);
  const topValue = top.reduce((sum, row) => sum + row.value, 0);
  const maxShare = Math.max(BAR_FLOOR, ...(data?.classes.map((row) => share(row) ?? 0) ?? [0]));

  const columns: DataTableColumn<SizeClass>[] = [
    { id: "class", header: "Account value", width: "minmax(104px,1.1fr)", cell: (row) => SIZE_TEXT[row.key] },
    { id: "bar", header: "Share of the value, drawn", headerHidden: true, width: "minmax(48px,1fr)", cell: (row) => ((share(row) ?? 0) >= BAR_FLOOR ? <BarCell segments={[{ value: share(row) ?? 0, tone: "hip3" }]} max={maxShare} /> : null) },
    { id: "share", header: "Of value", width: "60px", numeric: true, cell: (row) => pctText(share(row)) },
    { id: "accounts", header: "Accounts", width: "64px", numeric: true, cell: (row) => countText(row.accounts) },
  ];

  const tip = (row: SizeClass) => (
    <>
      <TipTitle>{SIZE_TEXT[row.key]}</TipTitle>
      <TipLine>
        <TipFigure label="Value" value={usdText(row.value)} />
        <TipFigure label="Traded, 7d" value={countText(row.tradedWeek)} />
        {row.atZero > 0 && <TipFigure label="At $0" value={countText(row.atZero)} />}
      </TipLine>
    </>
  );

  return (
    <Panel
      id="traders-account-size"
      title="Account size"
      suffix="value now"
      capture={{ filename: "traders-account-size" }}
      figures={
        data && (
          <Figures>
            <Figure label="Value, listed" value={usdText(data.valueListed)} sub={`of ${countText(data.listed)} accounts`} />
            <Figure label="$1M or more" size="sm" value={countText(topAccounts)} sub={`${pctText(total > 0 ? topValue / total : null)} of the value`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Value now, not at the start" }, { label: "Listed accounts" }]} />}
      door={{ label: "Distribution", href: "/traders/distribution" }}
      emptyLabel="No account is listed"
      skeletonSize={6}
      {...state}
    >
      {data && <DataTable caption="Listed accounts by their value now" columns={columns} rows={data.classes} rowId={(row) => row.key} rowHeight={32} rowTip={tip} />}
    </Panel>
  );
}
