"use client";

import { useRef, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { blockToPanelState } from "@/components/socle/panel-state";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HIP4_REASON, hip4MarketsKey, type Hip4ListedMarket, type Hip4MarketsQuery, type Hip4MarketsTable, type useHip4Markets } from "@/services/hip4";
import { CardValue, PHONE_CARD_LIMIT } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NO_PRICE_LINE } from "../../deployer/labels";
import { noPriceReason } from "../../deployer/model";
import { columnEmpty } from "../../deployers/model";
import { hip4Door } from "../../shared/doors";
import { WHOLE_IN_IMAGE } from "../../shared/cells";
import { ListInstead, ListPager, ListWaiting, pagerButton } from "../../shared/Paging";
import { collateralCell, contractsCell, ListedCloses, ListedMarketName, ListedPriceCell, ListedPriceLine } from "../cells";
import { marketsText } from "../labels";
import { filtersSet, shownPrice, titlesMissing } from "../model";
import { selectionText } from "../table";
import { MarketsTools, type MarketsToolsProps } from "./MarketsTools";

const EXPECTED = ["hyperliquid"] as const;
const ROW_HEIGHT = 38;

const rowId = (row: Hip4ListedMarket) => `${row.kind}-${row.id}`;

/**
 * A title is written whole, so a row is as tall as its title needs (the table of the kit draws rows of one height). In an
 * image the rows are one line again.
 */
const TALL_ROWS =
  "[&_[role=cell]]:!h-auto [&_[role=cell]]:!min-h-[var(--rh)] [&_[role=cell]]:!self-stretch [&_[role=cell]]:!whitespace-normal [&_[role=cell]]:py-1 " +
  "[[data-capture-frame]_&_[role=cell]]:!h-[var(--rh)] [[data-capture-frame]_&_[role=cell]]:!min-h-0 [[data-capture-frame]_&_[role=cell]]:!whitespace-nowrap [[data-capture-frame]_&_[role=cell]]:!py-0";

/**
 * The columns. One goes only when no market of the whole selection has its value, so paging never moves the columns: that
 * is known when the page holds the selection, or when the source of the value is not read at all (the trades for the
 * price, the contexts for the contracts and the collateral).
 */
function tableColumns(data: Hip4MarketsTable, query: Hip4MarketsQuery, readAt: number | null, noContexts: boolean): Array<FitColumn<Hip4ListedMarket>> {
  const { rows, total } = data;
  const whole = total <= rows.length;
  const none = (value: (row: Hip4ListedMarket) => unknown) => whole && columnEmpty(rows, value);
  const noPrice = none(shownPrice) || rows.every((row) => row.price.reason === "HIP4_FILLS_FEED_OFF");
  const list: Array<FitColumn<Hip4ListedMarket> | false> = [
    { id: "market", header: "Market", width: "minmax(220px,2.4fr)", need: 220, fold: 0, cell: (row) => <ListedMarketName row={row} deployer={query.deployer === null} /> },
    !noPrice && { id: "price", header: "Last price", width: "minmax(128px,1fr)", need: 128, fold: 1, numeric: true, cell: (row) => <ListedPriceCell row={row} readAt={readAt} /> },
    !noContexts && !none((row) => row.contracts24h) && { id: "contracts", header: "Contracts, 24h", width: "minmax(96px,0.7fr)", need: 96, fold: 0, numeric: true, cell: (row) => contractsCell(row) },
    !noContexts && !none((row) => row.collateralUsdc) && { id: "collateral", header: "Collateral, USDC", width: "minmax(108px,0.7fr)", need: 108, fold: 2, numeric: true, cell: (row) => collateralCell(row) },
    !none((row) => row.closesAt) && { id: "closes", header: "Closes, UTC", width: "minmax(104px,0.7fr)", need: 104, fold: 0, numeric: true, cell: (row) => <ListedCloses row={row} readAt={readAt} end /> },
  ];
  return list.filter((column): column is FitColumn<Hip4ListedMarket> => column !== false);
}

interface MarketsTablePanelProps extends Omit<MarketsToolsProps, "names" | "counts" | "phone" | "anyAwaiting"> {
  read: ReturnType<typeof useHip4Markets>;
  onPage: (page: number) => void;
}

/**
 * The list of the open markets: filtered, searched, sorted and paged by the service, one request with the rest of the
 * page. Its rows and its counts are drawn only for the answer of the query on screen: while another is read, the rows
 * are a placeholder, never the previous selection under the new words.
 */
export function MarketsTablePanel({ read, query, onQuery, onPage, text, onText, onClear }: MarketsTablePanelProps) {
  const phone = useIsPhone();
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const top = useRef<HTMLDivElement>(null);
  // A phone draws ten cards of a page until asked for the rest; another page or filter starts at ten again.
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const allCards = openedFor === hip4MarketsKey(query);

  const answered = read.data && read.data.key === hip4MarketsKey(query) ? read.data : null;
  const unknown = answered?.known === false;
  const block = answered?.known ? answered.answer.table : null;
  const data = block?.data ?? null;
  const failed = !answered && read.error !== null && !read.isLoading;
  const pending = !answered && !failed;
  const last = read.last?.table.data ?? null;
  const glance = read.last?.glance.data ?? null;
  const listed = glance?.marketsOpen.total ?? null;
  const rows = data?.rows ?? [];
  const readAt = block?.readAt ?? null;

  const state = block ? blockToPanelState(block) : null;
  // The panel holds its skeleton only before the first answer: after it, a read in progress or failed is said inside,
  // under the controls, which must stay usable.
  const status = read.last === null ? (failed ? "error" : pending ? "loading" : "ready") : state && data ? (state.status === "ready" && read.isStale ? "stale" : state.status) : "ready";

  const set = filtersSet(query);
  const turn = (page: number) => {
    onPage(page);
    // The pager is under the rows: the next page is read from its first row. Nothing moves when that is already in view.
    top.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  // Without the contexts no market of any page has contracts or collateral.
  const noContexts = block?.reasons.includes(HIP4_REASON.contextsNoCopy) ?? false;
  const priced = rows.some((row) => shownPrice(row) !== null);
  const unpriced = rows.filter((row) => row.status === "live");
  const legend = [
    ...(rows.length === 0
      ? []
      : priced
        ? [{ label: "Last price: the last trade our feed received" }]
        : unpriced.length > 0
          ? [{ label: NO_PRICE_LINE[noPriceReason(unpriced)] }]
          : [{ label: "No price is shown after a market's closing time" }]),
    ...(rows.length > 0 && (noContexts || (columnEmpty(rows, (row) => row.contracts24h) && columnEmpty(rows, (row) => row.collateralUsdc))) ? [{ label: "Contracts and collateral are not read" }] : []),
    ...(titlesMissing(block) ? [{ label: "Titles are not read: markets go by number" }] : []),
    { label: "Closing times from each market's description" },
    { label: "Collateral: our own method, not Hyperliquid's" },
  ];

  return (
    <Panel
      id="hip4-markets-list"
      title="All markets"
      suffix={data ? (set > 0 && listed !== null ? `${marketsText(data.total)} of ${formatCount(listed)}` : marketsText(data.total)) : "one row per market"}
      capture={data && rows.length > 0 ? { filename: "hip4-markets", claim: `${marketsText(data.total)} open on HIP-4, ${selectionText(query)}.` } : false}
      legend={<Legend items={legend} className="max-[760px]:whitespace-normal" />}
      door={hip4Door("Activity")}
      source={state && data && state.source.length > 0 ? state.source : EXPECTED}
      readAt={data ? readAt : null}
      status={status}
      onRetry={read.refetch}
      skeletonSize={8}
      reserveHeight={420}
    >
      <div ref={top} className="scroll-mt-24">
        <MarketsTools query={query} onQuery={onQuery} text={text} onText={onText} onClear={onClear} names={last?.counts ?? null} counts={data?.counts ?? null} anyAwaiting={(glance?.awaiting ?? 0) > 0} phone={phone} />
      </div>
      {pending && <ListWaiting scope="markets" rows={Math.max(1, last?.rows.length ?? query.size)} rowHeight={ROW_HEIGHT} label="Reading the markets" />}
      {failed && <ListInstead scope="markets" text="These markets could not be loaded." action={{ label: "Retry", onClick: read.refetch }} />}
      {unknown && <ListInstead scope="markets" text={`${query.deployer} is not a deployer the service knows.`} action={{ label: "All deployers", onClick: () => onQuery({ deployer: null }) }} />}
      {block && !data && <ListInstead scope="markets" text="The list could not be read." action={{ label: "Retry", onClick: read.refetch }} />}
      {data && data.total === 0 && <ListInstead scope="markets" text="No market matches." action={{ label: "Clear the filters", onClick: onClear }} />}
      {data && data.total > 0 && (
        <>
          {phone ? (
            <ul data-markets-cards className="-mx-4">
              {(allCards ? rows : rows.slice(0, PHONE_CARD_LIMIT)).map((row) => (
                <li key={rowId(row)} className="border-t border-border-subtle px-4 py-3">
                  <div className="text-[14px] leading-5">
                    <ListedMarketName row={row} deployer={query.deployer === null} />
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-x-3">
                    <CardValue label="Contracts, 24h" value={contractsCell(row, false)} />
                    <CardValue label="Collateral, USDC" value={collateralCell(row, false)} />
                    <CardValue label="Closes, UTC" value={<span className="block whitespace-normal text-[13px] font-normal leading-5"><ListedCloses row={row} readAt={readAt} /></span>} />
                  </div>
                  <ListedPriceLine row={row} readAt={readAt} />
                </li>
              ))}
              {!allCards && rows.length > PHONE_CARD_LIMIT && (
                <li className="border-t border-border-subtle px-4 pt-3">
                  <button type="button" className={`${pagerButton} w-full justify-center`} onClick={() => setOpenedFor(hip4MarketsKey(query))}>
                    {`Show all ${formatCount(rows.length)} rows of this page`}
                  </button>
                </li>
              )}
            </ul>
          ) : (
            <div ref={boxRef} className={`${WHOLE_IN_IMAGE} ${TALL_ROWS}`}>
              <DataTable caption="Open markets" columns={fitColumns(tableColumns(data, query, readAt, noContexts), boxWidth)} rows={rows} rowId={rowId} rowHeight={ROW_HEIGHT} captureRows={10} />
            </div>
          )}
        </>
      )}
      {/* The pager stays while a page is read, so the button that asked for it keeps the focus. */}
      {(pending ? read.last !== null : data !== null && data.total > 0) && <ListPager scope="markets" data={data} asked={query.page} readingText="Reading the markets" onTurn={turn} />}
    </Panel>
  );
}
