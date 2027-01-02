"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4DeployerMarket, Hip4DeployerMarkets, Hip4DeployerPage } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { Dash, WHOLE_IN_IMAGE } from "../../shared/cells";
import { columnEmpty } from "../../deployers/model";
import { plural, WHY } from "../../deployers/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { hip4Door } from "../../shared/doors";
import { MarketLink } from "../../shared/MarketLink";
import { closesText, collateralText, contractsText, titlesAreNumbers, untilText } from "../../shared/labels";
import { NO_PRICE_LINE } from "../labels";
import { availableSorts, marketId, nextToClose, noPriceReason, pricedCount, sortMarkets, type MarketSort } from "../model";
import type { Hip4DeployerPageRead } from "../read";
import { CloseCell, CloseValue, kindLine, PriceCell, PriceLine, TitleCell } from "./cells";

const pick = (page: Hip4DeployerPage) => page.markets;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4DeployerMarkets) => data.rows.length === 0;

/** Rows a desktop table starts with, and how many more each press adds: the busiest deployer has over a hundred. */
const FIRST_ROWS = 10;
const MORE_ROWS = 20;

const contractsCell = (row: Hip4DeployerMarket, end = true) =>
  row.contracts24h === null ? <Dash why={WHY.contracts} end={end} /> : <span title={`${formatCount(row.contracts24h)} contracts`}>{contractsText(row.contracts24h)}</span>;
const collateralCell = (row: Hip4DeployerMarket, end = true) =>
  row.collateralUsdc === null ? <Dash why={WHY.collateral} end={end} /> : <span title={`${formatCount(row.collateralUsdc)} USDC`}>{collateralText(row.collateralUsdc)}</span>;

/** The columns of the table; a column nothing was read for is left out, and the rest fold to the box. */
function tableColumns(rows: readonly Hip4DeployerMarket[], readAt: number | null, priced: boolean): Array<FitColumn<Hip4DeployerMarket>> {
  const list: Array<FitColumn<Hip4DeployerMarket> | false> = [
    { id: "market", header: "Market", width: "minmax(220px,2.4fr)", need: 220, fold: 0, cell: (row) => <TitleCell row={row} /> },
    priced && { id: "price", header: "Last price", width: "minmax(180px,1.2fr)", need: 180, fold: 1, numeric: true, cell: (row) => <PriceCell row={row} readAt={readAt} /> },
    !columnEmpty(rows, (row) => row.contracts24h) && { id: "contracts", header: "Contracts, 24h", width: "minmax(96px,0.7fr)", need: 96, fold: 0, numeric: true, cell: (row) => contractsCell(row) },
    !columnEmpty(rows, (row) => row.collateralUsdc) && { id: "collateral", header: "Collateral, USDC", width: "minmax(108px,0.8fr)", need: 108, fold: 2, numeric: true, cell: (row) => collateralCell(row) },
    { id: "closes", header: "Closes (UTC)", width: "minmax(124px,0.9fr)", need: 124, fold: 0, cell: (row) => <CloseCell row={row} readAt={readAt} /> },
  ];
  return list.filter((column): column is FitColumn<Hip4DeployerMarket> => column !== false);
}

/**
 * The deployer's open markets, one row per question or isolated outcome, sorted by the switch (no read on a switch). The
 * price column is the last trade seen; when no row has one the column is left out and the legend says why. A title is
 * the door to its market's page.
 */
export function OpenMarketsPanel({ read }: { read: Hip4DeployerPageRead }) {
  const phone = useIsPhone();
  const [choice, setChoice] = useState<MarketSort>("contracts");
  const [shown, setShown] = useState(FIRST_ROWS);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.markets ?? null;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? null;
  const offered = useMemo(() => availableSorts(data?.rows ?? []), [data]);
  const sort = offered.some(({ value }) => value === choice) ? choice : (offered[0]?.value ?? choice);
  const rows = useMemo(() => sortMarkets(data?.rows ?? [], sort), [data, sort]);
  const priced = pricedCount(rows);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = useMemo(() => fitColumns(tableColumns(rows, readAt, priced > 0), phone ? 0 : boxWidth), [rows, readAt, priced, phone, boxWidth]);
  const next = nextToClose(rows);
  const more = Math.min(MORE_ROWS, rows.length - shown);
  const name = read.data ? deployerLabel(read.data.deployer) : "";

  const tip = (row: Hip4DeployerMarket) => (
    <>
      <TipTitle>{row.title}</TipTitle>
      <TipLine>
        {row.contracts24h !== null && <TipFigure label="Contracts, 24h" value={formatCount(row.contracts24h)} />}
        {row.collateralUsdc !== null && <TipFigure label="Collateral, USDC" value={formatCount(row.collateralUsdc)} />}
      </TipLine>
      <TipLine>
        <TipFigure label="Outcomes" value={formatCount(row.outcomeCount)} />
      </TipLine>
    </>
  );

  const legend = [
    ...(data && rows.length > 0 ? [{ label: priced > 0 ? "Last price: the last trade our feed received" : NO_PRICE_LINE[noPriceReason(rows)] }] : []),
    ...(data && data.total > rows.length ? [{ label: `The ${formatCount(rows.length)} with the most contracts, of ${formatCount(data.total)}` }] : []),
    ...(rows.length > 0 && columnEmpty(rows, (row) => row.contracts24h) && columnEmpty(rows, (row) => row.collateralUsdc) ? [{ label: "Contracts and collateral are not read" }] : []),
    ...(block && titlesAreNumbers(block.reasons) ? [{ label: "Titles are not read: markets go by number" }] : []),
    { label: "Closing times from each market's description" },
  ];

  return (
    <Panel
      id="hip4-deployer-markets"
      title="Open markets"
      suffix={phone ? undefined : "one row per question or isolated outcome"}
      control={
        offered.length > 1 ? (
          <span className="flex items-center gap-2">
            <span className="text-[13px] text-text-secondary max-[760px]:sr-only">Sort by</span>
            <PanelSegment label="Sort the markets" options={offered} value={sort} onChange={setChoice} />
          </span>
        ) : undefined
      }
      capture={{ filename: "hip4-deployer-markets", claim: data ? `${name} · ${plural(data.total, "open market", "open markets")}.` : undefined }}
      figures={
        data &&
        (next !== null || priced > 0) && (
          <Figures>
            {next !== null && <Figure label="Next to close" size="sm" value={closesText(next, readAt)} sub={readAt === null ? "UTC" : `UTC, in ${untilText(next, readAt)}`} />}
            {priced > 0 && <Figure label="With a price" size="sm" value={`${formatCount(priced)} of ${formatCount(rows.length)}`} sub="open markets" />}
          </Figures>
        )
      }
      legend={<Legend items={legend} />}
      door={hip4Door("Markets")}
      emptyLabel="No open market"
      skeletonSize={6}
      reserveHeight={300}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={marketId}
          title="Open markets"
          description={`The open markets of ${name}.`}
          card={(row) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <MarketLink market={row} className="block break-words text-[14px] leading-5">
                {row.title}
              </MarketLink>
              <span className="block text-[12px] leading-4 text-text-secondary">
                {kindLine(row)}
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-x-3">
                <CardValue label="Contracts, 24h" value={contractsCell(row, false)} />
                <CardValue label="Collateral, USDC" value={collateralCell(row, false)} />
                <CardValue label="Closes (UTC)" value={<CloseValue row={row} readAt={readAt} />} />
              </div>
              {priced > 0 && <PriceLine row={row} readAt={readAt} />}
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption="Open markets" columns={columns} rows={rows.slice(0, shown)} rowId={marketId} rowHeight={38} rowTip={tip} captureRows={8} emptyLabel="No open market" />
          {more > 0 && (
            <div data-capture-hide className="mt-3 flex items-center gap-3 text-[12px] leading-4 text-text-secondary">
              <span aria-live="polite">{`Showing ${formatCount(shown)} of ${formatCount(rows.length)}`}</span>
              <button type="button" onClick={() => setShown((value) => value + MORE_ROWS)} className="focus-ring ml-auto inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2">
                {`Show ${formatCount(more)} more`}
              </button>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
