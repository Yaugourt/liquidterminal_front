"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useViewRows } from "@/components/socle/PanelView";
import { BarCell } from "@/components/socle/RankBar";
import { formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FundingPaid, PerpsFunding } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { paidFigures, paidRows, type PaidFacts } from "../model";
import { historyColumn } from "../../shared/history/MarketHistory";
import { useFundingPanel, type FundingRead } from "../useFundingPanel";

/** Rows before "Show all": the height of By segment beside it, which lists its DEXs and its categories. */
const PAGE_SIZE = 13;

const pick = (answer: PerpsFunding) => answer.paid;
const isEmpty = (data: FundingPaid) => data.markets === 0;

/**
 * What one side pays the other in a day if the rates and the positions stayed as they are: the market that moves
 * the most, the ten largest markets' part of the day, and every market ranked by its dollars. An approximate
 * figure (open interest at the mark), never a payment that was made.
 */
export function PaidPanel({ read }: { read: FundingRead }) {
  const state = useFundingPanel(read, pick, { isEmpty });
  const block = read.data?.paid.data ?? null;
  const figures = useMemo(() => (block ? paidFigures(block) : null), [block]);
  const rows = useMemo(() => (block ? paidRows(block) : []), [block]);
  // Alone beside "By segment" in Tables, one more row keeps the two panels level.
  const pageSize = useViewRows(PAGE_SIZE, PAGE_SIZE + 1);
  const max = Math.max(1, ...rows.map((row) => row.usd));
  const columns = useMemo<DataTableColumn<PaidFacts>[]>(
    () => [
      { id: "market", header: "Market", width: "minmax(104px,1fr)", sortValue: (row) => marketText(row.id), cell: (row) => <MarketName id={row.id} href={marketHref(row.id)} /> },
      // Longs pay is the ink of the page, shorts pay the quiet fill: the same two tones as the ribbon's bar.
      { id: "bar", header: "", width: "minmax(24px,1.2fr)", cell: (row) => <BarCell segments={[{ value: row.usd, tone: row.payer === "longs" ? "native" : "muted" }]} max={max} /> },
      { id: "pays", header: "Pays", width: "auto", sortValue: (row) => row.payer, cell: (row) => (row.payer === "longs" ? "Longs" : "Shorts") },
      { id: "usd", header: "Per day", width: "auto", numeric: true, sortValue: (row) => row.usd, cell: (row) => formatUsdFigure(row.usd) },
      historyColumn((row) => row.id),
    ],
    [max]
  );
  const largest = figures?.largest ?? null;

  return (
    <Panel
      id="perps-funding-paid"
      title="Funding in dollars"
      suffix="per day, approx."
      emptyLabel="No market moves dollars"
      capture={{ filename: "funding-in-dollars", claim: largest ? `${marketText(largest.id)} moves the most funding, about ${formatUsdFigure(largest.usd)} a day, paid by ${largest.payer}.` : undefined }}
      figures={
        figures && (
          <Figures>
            <Figure label="Largest a day" value={formatUsdFigure(largest?.usd)} sub={largest ? marketText(largest.id) : undefined} />
            <Figure label="Ten largest" value={formatShare(figures.topShare, 1)} sub="of the day total" size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Longs pay", tone: "native" }, { label: "Shorts pay", tone: "muted" }, { label: "Rate x open interest at the mark x 24" }]} />}
      skeletonSize={10}
      reserveHeight={440}
      {...state}
    >
      {block && <DataTable caption="Funding paid per day by market" columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={32} defaultSort={{ column: "usd", direction: "desc" }} pageSize={pageSize} emptyLabel="No market" />}
    </Panel>
  );
}
