"use client";

import { useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Activity, Hip4ActivityMostTraded, Hip4TradedMarket } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { priceText } from "../../deployer/labels";
import { lastPrice } from "../../deployer/model";
import { columnEmpty } from "../../deployers/model";
import { Dash, WHOLE_IN_IMAGE } from "../../shared/cells";
import { hip4Door } from "../../shared/doors";
import { closesText, collateralText, contractsText } from "../../shared/labels";
import { MarketCell } from "../../shared/MarketCell";
import { BarValue } from "../cells";
import { WHY } from "../labels";
import { heldByFirst } from "../model";
import type { Hip4ActivityRead } from "../read";

const pick = (answer: Hip4Activity) => answer.mostTraded;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4ActivityMostTraded) => data.rows.length === 0;

type Count = "10" | "25";
const COUNTS: ReadonlyArray<{ value: Count; label: string }> = [
  { value: "10", label: "10" },
  { value: "25", label: "25" },
];

/** A row with its place in the ranking. */
type Ranked = Hip4TradedMarket & { rank: number };
const marketId = (row: Hip4TradedMarket): string => `${row.kind}-${row.id}`;

const contractsCell = (row: Ranked, max: number) =>
  row.contracts24h === null ? <Dash why={WHY.contracts} /> : <BarValue text={contractsText(row.contracts24h)} value={row.contracts24h} max={max} />;
const shareCell = (value: number | null, end = true) => (value === null ? <Dash why={WHY.share} end={end} /> : pctText(value));

function tableColumns(rows: readonly Ranked[], readAt: number | null, max: number): Array<FitColumn<Ranked>> {
  const list: Array<FitColumn<Ranked> | false> = [
    { id: "rank", header: "#", width: "24px", need: 24, fold: 0, numeric: true, cell: (row) => <span className="text-[12px] text-text-tertiary">{row.rank}</span> },
    { id: "market", header: "Market", width: "minmax(220px,2.4fr)", need: 220, fold: 0, cell: (row) => <MarketCell row={row} /> },
    !columnEmpty(rows, (row) => row.contracts24h) && { id: "contracts", header: "Contracts, 24h", width: "minmax(130px,1fr)", need: 130, fold: 0, numeric: true, cell: (row) => contractsCell(row, max) },
    !columnEmpty(rows, (row) => row.shareOfContracts) && { id: "share", header: "Share", width: "minmax(64px,0.5fr)", need: 64, fold: 0, numeric: true, cell: (row) => shareCell(row.shareOfContracts) },
    !columnEmpty(rows, (row) => row.cumulativeShare) && { id: "cumulative", header: "Cumulative share", width: "minmax(112px,0.6fr)", need: 112, fold: 1, numeric: true, cell: (row) => shareCell(row.cumulativeShare) },
  ];
  return list.filter((column): column is FitColumn<Ranked> => column !== false);
}

/** The tip of a row: what the table has no column for. */
function tip(row: Ranked, readAt: number | null) {
  const price = lastPrice(row.price);
  return (
    <>
      <TipTitle>{row.title}</TipTitle>
      <TipLine>
        {row.contracts24h !== null && <TipFigure label="Contracts, 24h" value={formatCount(row.contracts24h)} />}
        {row.collateralUsdc !== null && <TipFigure label="Collateral" value={collateralText(row.collateralUsdc)} />}
      </TipLine>
      <TipLine>
        {price !== null && <TipFigure label="Last price" value={priceText(price)} />}
        {row.closesAt !== null && <TipFigure label="Closes" value={`${closesText(row.closesAt, readAt)} UTC`} />}
      </TipLine>
    </>
  );
}

/**
 * The markets with the most contracts traded in the last 24 hours, 10 or 25 (a switch reads nothing), each with its share
 * and the share held by it and all those above. A ranking is a sort by one named measure, never by title.
 */
export function TradedPanel({ read }: { read: Hip4ActivityRead }) {
  const phone = useIsPhone();
  const [count, setCount] = useState<Count>("10");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.mostTraded ?? null;
  const all = block?.data?.rows ?? [];
  const rows: Ranked[] = all.slice(0, Number(count)).map((row, index) => ({ ...row, rank: index + 1 }));
  const max = Math.max(0, ...rows.map((row) => row.contracts24h ?? 0));
  const held = heldByFirst(all, 10);
  const where = read.data?.where.data ?? null;
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const readAt = block?.readAt ?? null;
  const columns = fitColumns(tableColumns(rows, readAt, max), boxWidth);

  return (
    <Panel
      id="hip4-activity-markets"
      title="Most traded markets"
      suffix="last 24 hours, by contracts"
      control={
        all.length > 10 ? (
          <span className="flex items-center gap-2">
            <span className="text-[13px] text-text-secondary max-[760px]:sr-only">Rows</span>
            <PanelSegment label="Number of markets" options={COUNTS} value={count} onChange={setCount} />
          </span>
        ) : undefined
      }
      capture={{ filename: "hip4-most-traded-markets", claim: held ? `${formatCount(held.markets)} markets hold ${pctText(held.share)} of the HIP-4 contracts traded in 24 hours.` : undefined }}
      figures={
        block?.data && (
          <Figures>
            {held && <Figure label={`Held by the first ${held.markets}`} value={pctText(held.share)} sub="of contracts" />}
            {where && where.marketsTraded !== null && <Figure label="Markets traded" size="sm" value={formatCount(where.marketsTraded)} sub={`of ${formatCount(where.marketsOpen)} open`} />}
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Ranked by contracts, never by title" }]} />}
      door={hip4Door("Markets")}
      emptyLabel="No market traded in 24 hours"
      skeletonSize={8}
      reserveHeight={400}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={marketId}
          title="Most traded markets"
          description="The markets with the most contracts traded in the last 24 hours."
          card={(row) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <span className="flex gap-2 text-[14px]">
                <span className="mono shrink-0 text-[12px] leading-[18px] text-text-tertiary">{row.rank}</span>
                <span className="min-w-0 flex-1">
                  <MarketCell row={row} wrap />
                </span>
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-x-3">
                <CardValue label="Contracts, 24h" value={row.contracts24h === null ? <Dash why={WHY.contracts} end={false} /> : contractsText(row.contracts24h)} />
                <CardValue label="Share" value={shareCell(row.shareOfContracts, false)} />
                <CardValue label="Cumulative" value={shareCell(row.cumulativeShare, false)} />
              </div>
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption="Most traded markets" columns={columns} rows={rows} rowId={marketId} rowHeight={38} rowTip={(row) => tip(row, readAt)} captureRows={10} />
        </div>
      )}
    </Panel>
  );
}
