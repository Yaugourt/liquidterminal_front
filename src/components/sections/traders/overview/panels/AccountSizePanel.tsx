"use client";

import { FlowBars } from "@/components/socle/charts/FlowBars";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { SizeClass, TradersAccountSize, TradersOverview } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BAR_FLOOR, countText, pctText, SIZE_TEXT, usdText } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import type { TradersRead } from "../read";

const pick = (answer: TradersOverview) => answer.accountSize;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: TradersAccountSize) => data.listed === 0;

/**
 * The listed accounts by their value now (not their value when they started): the share of the value each class holds
 * and how many accounts it has, as a mirror and in Tables as figures. A share under half a percent is written and not drawn.
 */
export function AccountSizePanel({ read }: { read: TradersRead }) {
  const form = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.accountSize.data ?? null;
  const total = data?.valueListed ?? 0;
  const share = (row: SizeClass) => (total > 0 ? row.value / total : null);
  const top = data?.classes.filter((row) => row.min >= 1_000_000) ?? [];
  const topAccounts = top.reduce((sum, row) => sum + row.accounts, 0);
  const topValue = top.reduce((sum, row) => sum + row.value, 0);
  const maxShare = Math.max(BAR_FLOOR, ...(data?.classes.map((row) => share(row) ?? 0) ?? [0]));

  const columns: DataTableColumn<SizeClass>[] = [
    { id: "class", header: "Account value", width: "minmax(92px,1.1fr)", cell: (row) => SIZE_TEXT[row.key] },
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
      title={form === "chart" ? "Many accounts, little money?" : "Account size"}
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
      legend={<Legend items={[...(form === "chart" ? [{ label: "Of accounts", tone: "native" as const }, { label: "Of value", tone: "hip3" as const }] : [{ label: "Listed accounts" }]), { label: "Value now, not at the start" }]} />}
      door={{ label: "Distribution", href: "/traders/distribution" }}
      emptyLabel="No account is listed"
      skeletonSize={6}
      {...state}
    >
      {data && (
        <Twin
          form={form}
          chart={
            <ChartFill height={216}>
              {(height) => (
                <FlowBars
                  height={height}
                  rowHeight={32}
                  rows={data.classes.map((row) => ({ id: row.key, sold: data.listed > 0 ? row.accounts / data.listed : 0, bought: share(row) ?? 0 }))}
                  caption="Share of the listed accounts and share of their value, by value now"
                  name={(row) => SIZE_TEXT[row.id as SizeClass["key"]]}
                  words={{ name: "Value now", left: "Of accounts", right: "Of value", end: "Accounts" }}
                  tones={{ left: "bg-text-primary", right: "bg-series-1" }}
                  end={(row) => countText(data.classes.find((c) => c.key === row.id)?.accounts)}
                  tip={(row) => {
                    const own = data.classes.find((c) => c.key === row.id);
                    return own ? (
                      <>
                        {tip(own)}
                        <TipLine>
                          <TipFigure label="Of accounts" value={pctText(row.sold)} />
                          <TipFigure label="Of value" value={pctText(row.bought)} />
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
