"use client";

import { AlertBell } from "@/components/socle/AlertBell";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatBasisPoints, formatCount, formatFundingYearPercent, formatPct, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FundingLists, MarketRow, PerpsFunding } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { historyColumn } from "../../shared/history/MarketHistory";
import { useFundingPanel, type FundingRead } from "../useFundingPanel";

const pick = (answer: PerpsFunding) => answer.lists;
const isEmpty = (data: FundingLists) => data.highest.length === 0 && data.lowest.length === 0;

/** Funding is not a direction: no up or down colour, only the sign. */
const columns = (heading: string): DataTableColumn<MarketRow>[] => [
  { id: "market", header: heading, width: "minmax(104px,1fr)", sortValue: (m) => marketText(m.id), cell: (m) => <MarketName id={m.id} href={marketHref(m.id)} /> },
  { id: "oi", header: "Open interest", width: "minmax(72px,auto)", numeric: true, sortValue: (m) => m.oiUsd, cell: (m) => formatUsdFigure(m.oiUsd) },
  { id: "hour", header: "Hourly", width: "minmax(72px,auto)", numeric: true, sortValue: (m) => m.fundingRate, cell: (m) => formatPct(m.fundingRate, { signed: true, decimals: 4 }) },
  { id: "year", header: "Per year", width: "minmax(72px,auto)", numeric: true, sortValue: (m) => m.fundingYr, cell: (m) => formatFundingYearPercent(m.fundingYr) },
  historyColumn((m) => m.id),
];

function ExtremeTip({ row }: { row: MarketRow }) {
  return (
    <>
      <TipTitle>{marketText(row.id)}</TipTitle>
      <TipLine>
        {row.premium !== null && <TipFigure label="Premium" value={`${formatBasisPoints(row.premium)} bp`} />}
        <TipFigure label="Volume" value={formatUsdFigure(row.volume24hUsd)} />
      </TipLine>
    </>
  );
}

/** The highest and the lowest annual rates among the markets at or above the open interest floor, ten each, and the bell for extreme funding on any market. */
export function ExtremesPanel({ read }: { read: FundingRead }) {
  const state = useFundingPanel(read, pick, { isEmpty });
  const lists = read.data?.lists.data ?? null;
  const top = lists?.highest[0];
  const bottom = lists?.lowest[0];

  return (
    <Panel
      id="perps-funding-extremes"
      title="Highest and lowest"
      suffix="annualized"
      bell={<AlertBell preset={{ type: "funding", label: "Alert on extreme funding on any market" }} />}
      capture={{
        filename: "funding-highest-lowest",
        claim: top && bottom ? `Among markets with ${formatUsdAxis(lists?.floorUsd ?? 1e6)} of open interest, longs pay the most on ${marketText(top.id)} (${formatFundingYearPercent(top.fundingYr)} a year) and shorts pay the most on ${marketText(bottom.id)} (${formatFundingYearPercent(bottom.fundingYr)}).` : undefined,
      }}
      legend={lists && <Legend items={[{ label: `${formatUsdAxis(lists.floorUsd)}+ open interest` }, { label: `${formatCount(lists.eligible)} markets` }]} />}
      emptyLabel="No market at the open interest floor"
      skeletonSize={10}
      reserveHeight={380}
      {...state}
    >
      {lists && (
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 max-[1100px]:grid-cols-1">
          <DataTable phoneColumns={["market", "year"]} caption="Highest funding" columns={columns("Highest")} rows={lists.highest} rowId={(m) => m.id} rowHeight={30} rowTip={(m) => <ExtremeTip row={m} />} captureRows={10} />
          <DataTable phoneColumns={["market", "year"]} caption="Lowest funding" columns={columns("Lowest")} rows={lists.lowest} rowId={(m) => m.id} rowHeight={30} rowTip={(m) => <ExtremeTip row={m} />} captureRows={10} />
        </div>
      )}
    </Panel>
  );
}
