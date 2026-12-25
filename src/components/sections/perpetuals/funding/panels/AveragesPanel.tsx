"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatFundingYearPercent } from "@/lib/formatters/numberFormatting";
import type { FundingAverages, PerpsFunding } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { averageFigures, AVERAGE_WINDOWS, basisWords, cellCoverage, type AverageFacts } from "../model";
import { historyColumn } from "../../shared/history/MarketHistory";
import { useHistoryPanel, type FundingRead } from "../useFundingPanel";

/** Rows the table shows before "Show all". */
const PAGE_SIZE = 12;

const pick = (answer: PerpsFunding) => answer.averages;
// A block that says `ok` can hold no market with a figure yet: the table would be empty, so the panel says it is.
const isEmpty = (data: FundingAverages) => averageFigures(data).rows.length === 0;

/** The alert on extreme funding of one market: the bell is drawn for the markets the backend can alert on (native ones today). */
const fundingAlert = (row: AverageFacts) => ({ type: "funding" as const, params: { coin: row.id }, label: `Alert on extreme funding on ${marketText(row.id)}` });

/**
 * The average annual funding of each market over 24 hours, 7 days and 30 days, from our own hourly table. A
 * market the history does not reach has no figure, and an average under the coverage floor is a dash that says so:
 * only markets with at least one figure are listed. What the hourly rates are made of is said in the foot.
 */
export function AveragesPanel({ read }: { read: FundingRead }) {
  const state = useHistoryPanel(read, pick, { isEmpty });
  const block = read.data?.averages.data ?? null;
  const figures = useMemo(() => (block ? averageFigures(block) : null), [block]);
  const hours = block?.windows;
  const columns = useMemo<DataTableColumn<AverageFacts>[]>(
    () => [
      { id: "market", header: "Market", width: "minmax(104px,1fr)", sortValue: (row) => marketText(row.id), cell: (row) => <MarketName id={row.id} href={marketHref(row.id)} /> },
      ...AVERAGE_WINDOWS.map(
        (span): DataTableColumn<AverageFacts> => ({ id: span.value, header: span.label, absent: "Less than 80% of the hours of this window read", width: "minmax(64px,auto)", numeric: true, sortValue: (row) => row.cells[span.value].avgYr, cell: (row) => formatFundingYearPercent(row.cells[span.value].avgYr) })
      ),
      historyColumn((row) => row.id),
    ],
    []
  );
  const basis = basisWords(figures?.basis ?? null);

  return (
    <Panel
      id="perps-funding-averages"
      title="Average by market"
      suffix="annualized"
      emptyLabel={state.emptyLabel ?? "No market has a history yet"}
      capture={{ filename: "funding-average-by-market" }}
      figures={
        figures && (
          <Figures>
            <Figure label="Markets with a history" value={formatCount(figures.rows.length)} sub={`of ${formatCount(figures.markets)}`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Average of the hourly rates" }, ...(basis ? [{ label: basis }] : [])]} />}
      skeletonSize={8}
      reserveHeight={420}
      {...state}
    >
      {figures && hours && (
        <DataTable phoneColumns={["market", "24h", "7d"]}
          caption="Average funding by market over 24 hours, 7 days and 30 days"
          columns={columns}
          rows={figures.rows}
          rowId={(row) => row.id}
          rowHeight={32}
          pageSize={PAGE_SIZE}
          emptyLabel="No market"
          rowBell={fundingAlert}
          rowTip={(row) => (
            <>
              <TipTitle>{marketText(row.id)}</TipTitle>
              <TipLine>
                {AVERAGE_WINDOWS.map((span) => (
                  <TipFigure key={span.value} label={span.label} value={cellCoverage(row.cells[span.value], hours[span.value].hours)} />
                ))}
              </TipLine>
            </>
          )}
        />
      )}
    </Panel>
  );
}
