"use client";

import { useState } from "react";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { SizeClass, TradersAccountSize, TradersOverview } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BAR_FLOOR, countText, pctText, SIZE_TEXT, usdText } from "../../shared/labels";
import { classesOf, neverTradedOf, neverTradedText, SIZE_BASES, type ClassShare, type SizeBase } from "../../shared/sizes";
import { Twin, useTwin } from "../../shared/Twin";
import type { TradersRead } from "../read";

const pick = (answer: TradersOverview) => answer.accountSize;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: TradersAccountSize) => data.listed === 0;
type SizeRow = ClassShare<SizeClass>;

/**
 * The listed accounts by their value now (not their value when they started): the share of the value each class holds
 * and how many accounts it has, as a mirror and in Tables as figures. A share under half a percent is written and not drawn.
 * The wallets that never traded can hold a large part of that value: the legend says so, and the switch leaves them out.
 */
export function AccountSizePanel({ read }: { read: TradersRead }) {
  const form = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.accountSize.data ?? null;
  const never = data ? neverTradedOf(data.classes) : null;
  const [chosen, setChosen] = useState<SizeBase>("listed");
  const base = never ? chosen : "listed";
  const sized = data ? classesOf(data.classes, base) : null;
  const total = sized?.value ?? 0;
  const top = sized?.rows.filter((row) => row.min >= 1_000_000) ?? [];
  const topAccounts = top.reduce((sum, row) => sum + row.accounts, 0);
  const topValue = top.reduce((sum, row) => sum + row.value, 0);
  const maxShare = Math.max(BAR_FLOOR, ...(sized?.rows.map((row) => row.valueShare ?? 0) ?? [0]));

  const columns: DataTableColumn<SizeRow>[] = [
    { id: "class", header: "Account value", width: "minmax(92px,1.1fr)", cell: (row) => SIZE_TEXT[row.key] },
    { id: "bar", header: "Share of the value, drawn", headerHidden: true, width: "minmax(48px,1fr)", cell: (row) => ((row.valueShare ?? 0) >= BAR_FLOOR ? <BarCell segments={[{ value: row.valueShare ?? 0, tone: "hip3" }]} max={maxShare} /> : null) },
    { id: "share", header: "Of value", width: "60px", numeric: true, cell: (row) => pctText(row.valueShare) },
    { id: "accounts", header: "Accounts", width: "64px", numeric: true, cell: (row) => countText(row.accounts) },
  ];

  const tip = (row: SizeRow) => (
    <>
      <TipTitle>{SIZE_TEXT[row.key]}</TipTitle>
      <TipLine>
        <TipFigure label="Value" value={usdText(row.value)} />
        <TipFigure label="Traded, 7d" value={countText(row.tradedWeek)} />
        {base === "listed" && row.atZero > 0 && <TipFigure label="At $0" value={countText(row.atZero)} />}
        {base === "listed" && (row.neverTraded?.accounts ?? 0) > 0 && <TipFigure label="Never traded" value={`${countText(row.neverTraded?.accounts)}, ${usdText(row.neverTraded?.value)}`} />}
      </TipLine>
    </>
  );

  return (
    <Panel
      id="traders-account-size"
      title={form === "chart" ? "Many accounts, little money?" : "Account size"}
      suffix="value now"
      control={never && <PanelSegment label="Accounts" options={SIZE_BASES} value={base} onChange={setChosen} />}
      controlWraps
      capture={{ filename: "traders-account-size" }}
      figures={
        sized && (
          <Figures>
            <Figure label={base === "listed" ? "Value, listed" : "Value, have traded"} value={usdText(sized.value)} sub={`of ${countText(sized.accounts)} accounts`} />
            <Figure label="$1M or more" size="sm" value={countText(topAccounts)} sub={`${pctText(total > 0 ? topValue / total : null)} of the value`} />
          </Figures>
        )
      }
      legend={<Legend items={[...(form === "chart" ? [{ label: "Of accounts", tone: "native" as const }, { label: "Of value", tone: "hip3" as const }] : [{ label: "Listed accounts" }]), { label: "Value now, not at the start" }, ...(never && data ? [{ label: base === "listed" ? neverTradedText(never, data.valueListed) : `Without the ${countText(never.accounts)} accounts that never traded` }] : [])]} />}
      door={{ label: "Distribution", href: "/traders/distribution" }}
      emptyLabel="No account is listed"
      skeletonSize={6}
      {...state}
    >
      {sized && (
        <Twin
          form={form}
          chart={
            <ChartFill height={216}>
              {(height) => (
                <FlowBars
                  height={height}
                  rowHeight={32}
                  rows={sized.rows.map((row) => ({ id: row.key, sold: row.accountShare ?? 0, bought: row.valueShare ?? 0 }))}
                  caption={`Share of the ${base === "listed" ? "listed accounts" : "listed accounts that have traded"} and share of their value, by value now`}
                  name={(row) => SIZE_TEXT[row.id as SizeClass["key"]]}
                  words={{ name: "Value now", left: "Of accounts", right: "Of value", end: "Accounts" }}
                  tones={{ left: "bg-text-primary", right: "bg-series-1" }}
                  end={(row) => countText(sized.rows.find((c) => c.key === row.id)?.accounts)}
                  tip={(row) => {
                    const own = sized.rows.find((c) => c.key === row.id);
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
          table={<DataTable caption={`${base === "listed" ? "Listed accounts" : "Listed accounts that have traded"}, by their value now`} columns={columns} rows={sized.rows} rowId={(row) => row.key} rowHeight={32} rowTip={tip} />}
        />
      )}
    </Panel>
  );
}
