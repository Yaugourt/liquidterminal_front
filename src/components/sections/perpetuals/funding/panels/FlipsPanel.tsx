"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatFundingYear, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FundingFlipRow, FundingFlips, PerpsFunding } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { basisWords, FLIP_WINDOWS, flipFigures, windowWords } from "../model";
import { historyColumn } from "../../shared/history/MarketHistory";
import { useHistoryPanel, type FundingRead } from "../useFundingPanel";

const pick = (answer: PerpsFunding) => answer.flips;
// No market reaches the coverage floor in either window: there is nothing to tell. A real zero (nobody changed side) is not empty.
const isEmpty = (data: FundingFlips) => data.windows["24h"].qualified === 0 && data.windows["7d"].qualified === 0;

const columns: DataTableColumn<FundingFlipRow>[] = [
  { id: "market", header: "Market", width: "minmax(88px,1fr)", sortValue: (row) => marketText(row.id), cell: (row) => <MarketName id={row.id} href={marketHref(row.id)} /> },
  { id: "from", header: "From", width: "auto", numeric: true, sortValue: (row) => row.from, cell: (row) => formatFundingYear(row.from) },
  { id: "to", header: "To", width: "auto", numeric: true, sortValue: (row) => row.to, cell: (row) => formatFundingYear(row.to) },
  { id: "oi", header: "Open interest", width: "auto", numeric: true, sortValue: (row) => row.oiUsd, cell: (row) => formatUsdFigure(row.oiUsd) },
  historyColumn((row) => row.id),
];

/**
 * The markets whose rate changed side between the first and the last hour of the window, 24 hours or 7 days,
 * with the rate they started and ended at. Only the markets the history reaches can be told: the figure says
 * how many that is, and what the hourly rates are made of (paid, sampled or both). While the hourly table is
 * being built the panel says so.
 */
export function FlipsPanel({ read }: { read: FundingRead }) {
  const state = useHistoryPanel(read, pick, { isEmpty });
  const [span, setSpan] = useState<"24h" | "7d">("7d");
  const block = read.data?.flips.data ?? null;
  const figures = useMemo(() => (block ? flipFigures(block, span) : null), [block, span]);
  const basis = basisWords(figures?.basis ?? null);

  return (
    <Panel
      id="perps-funding-flips"
      title="Changed side"
      suffix={windowWords(span)}
      control={<PanelSegment label="Window" options={FLIP_WINDOWS} value={span} onChange={setSpan} />}
      emptyLabel={state.emptyLabel ?? "No market has a history yet"}
      capture={{ filename: "funding-changed-side", claim: figures && figures.qualified > 0 ? `${formatCount(figures.count)} of ${formatCount(figures.qualified)} markets with a history changed side in ${windowWords(span)}.` : undefined }}
      figures={
        figures && (
          <Figures>
            <Figure label="Changed side" value={formatCount(figures.count)} sub={`of ${formatCount(figures.qualified)} with a history`} />
            <Figure label="Share" value={formatShare(figures.count, figures.qualified, { decimals: 0 })} size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "First hour to last hour of the window, annualized" }, ...(figures && figures.count > figures.rows.length ? [{ label: `Listed: the ${formatCount(figures.rows.length)} with the most open interest` }] : []), ...(basis ? [{ label: basis }] : [])]} />}
      skeletonSize={8}
      reserveHeight={380}
      {...state}
    >
      {figures && (
        <DataTable phoneColumns={["market", "from", "to"]}
          caption={`Markets that changed side in ${windowWords(span)}`}
          columns={columns}
          rows={figures.rows}
          rowId={(row) => row.id}
          rowHeight={32}
          // The same page as Average by market beside it, so the two panels keep one height; "Show all" opens the rest.
          pageSize={12}
          emptyLabel="No market changed side"
          rowTip={(row) => (
            <>
              <TipTitle>{marketText(row.id)}</TipTitle>
              <TipLine>
                <TipFigure label="Hourly" value={`${formatFundingYear(row.from)} to ${formatFundingYear(row.to)}`} />
                <TipFigure label="Hours with a rate" value={formatShare(row.coverage, 1, { decimals: 0 })} />
              </TipLine>
            </>
          )}
        />
      )}
    </Panel>
  );
}
