"use client";

import { useRef, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { blockToPanelState } from "@/components/socle/panel-state";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { hip4SettledKey, type Hip4SettledQuery, type Hip4SettledRow, type Hip4SettledTable, type useHip4Settled } from "@/services/hip4";
import { PHONE_CARD_LIMIT } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { columnEmpty } from "../../deployers/model";
import { WHOLE_IN_IMAGE } from "../../shared/cells";
import { closesCell, delayCell, InstantCell, priceCell, ResultCell, ResultMarket } from "../cells";
import { closedText, resultsText, resultText } from "../labels";
import { filtersSet } from "../model";
import { selectionText } from "../table";
import { SettledTools, type SettledToolsProps } from "./SettledTools";

const EXPECTED = ["hyperliquid", "hypedexer"] as const;
const ROW_HEIGHT = 38;
const NARROW = 960;

const rowId = (row: Hip4SettledRow) => String(row.outcomeId);

/**
 * The columns. One goes only when no result of the whole selection has its value, so paging never moves the columns: that
 * is known when the page holds the selection, and for the price when the counts say no result has one. A folded "Closes"
 * is written under the market instead.
 */
function tableColumns(data: Hip4SettledTable, query: Hip4SettledQuery, readAt: number | null, width: number): Array<FitColumn<Hip4SettledRow>> {
  const { rows, total, counts } = data;
  const whole = total <= rows.length;
  const none = (value: (row: Hip4SettledRow) => unknown) => whole && columnEmpty(rows, value);
  const noPrice = query.detail === "none" || (query.detail === null && counts.detail.values.price === 0) || none((row) => row.settlementPrice);
  const list: Array<FitColumn<Hip4SettledRow> | false> = [
    { id: "market", header: "Market", width: "minmax(230px,2.4fr)", need: 230, fold: 0, cell: (row) => <ResultMarket row={row} /> },
    { id: "result", header: "Result", width: "minmax(56px,0.4fr)", need: 56, fold: 0, numeric: true, cell: (row) => <ResultCell row={row} /> },
    { id: "settled", header: "Settled, UTC", width: "minmax(176px,1fr)", need: 176, fold: 0, numeric: true, cell: (row) => <InstantCell row={row} readAt={readAt} /> },
    // Under 960 px of table the short heading leaves the market its room.
    !noPrice && { id: "price", header: width > 0 && width < NARROW ? "Price" : "Settlement price", width: width > 0 && width < NARROW ? "minmax(72px,0.6fr)" : "minmax(104px,0.7fr)", need: width > 0 && width < NARROW ? 72 : 104, fold: 1, numeric: true, cell: (row) => priceCell(row) },
    !none((row) => row.closesAt) && { id: "closes", header: "Closes, UTC", width: "minmax(92px,0.7fr)", need: 92, fold: 2, numeric: true, cell: (row) => closesCell(row, readAt) },
    !none((row) => row.delayMs) && { id: "delay", header: "Delay", width: "minmax(62px,0.5fr)", need: 62, fold: 0, numeric: true, cell: (row) => delayCell(row) },
  ];
  const all = list.filter((column): column is FitColumn<Hip4SettledRow> => column !== false);
  const kept = fitColumns(all, width);
  const closesFolded = all.some((column) => column.id === "closes") && !kept.some((column) => column.id === "closes");
  if (!closesFolded) return kept;
  return kept.map((column) => (column.id === "market" ? { ...column, cell: (row: Hip4SettledRow) => <ResultMarket row={row} closes={closedText(row, readAt)} /> } : column));
}

/** Rows of placeholder while a page is read, as tall as the rows they replace, so the page does not jump. */
function Waiting({ rows }: { rows: number }) {
  return (
    <div data-settled-pending role="status" aria-label="Reading the results" style={{ minHeight: 28 + rows * ROW_HEIGHT }}>
      {Array.from({ length: Math.min(rows, 25) }, (_, index) => (
        <div key={index} aria-hidden className="flex h-[38px] items-center border-t border-border-subtle">
          <span className="h-3 w-full animate-pulse rounded-[2px] bg-surface-2" />
        </div>
      ))}
    </div>
  );
}

const pagerButton = "focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent max-[760px]:h-11 max-[760px]:px-3";

/** A button of the pager. Off, it says so (`aria-disabled`) but keeps the focus, which a disabled button would drop. */
function Turn({ label, off, onClick }: { label: string; off: boolean; onClick: () => void }) {
  return (
    <button type="button" className={pagerButton} aria-disabled={off} onClick={off ? undefined : onClick}>
      {label}
    </button>
  );
}

/** What a line in place of the rows says, with the way out of it. */
function Instead({ text, action }: { text: string; action: { label: string; onClick: () => void } }) {
  return (
    <div role="status" data-settled-instead className="flex min-h-[152px] flex-col items-center justify-center gap-3 border-t border-border-subtle text-center text-[13px] text-text-secondary">
      <span>{text}</span>
      <button type="button" className={pagerButton} onClick={action.onClick}>
        {action.label}
      </button>
    </div>
  );
}

interface SettledTablePanelProps extends Omit<SettledToolsProps, "names" | "counts" | "phone"> {
  read: ReturnType<typeof useHip4Settled>;
  onPage: (page: number) => void;
}

/**
 * The list of the results held: filtered, searched, sorted and paged by the service, one request with the rest of the
 * page. Its rows and its counts are drawn only for the answer of the query on screen: while another is read, the rows
 * are a placeholder, never the previous selection under the new words.
 */
export function SettledTablePanel({ read, query, onQuery, onPage, text, onText, onClear }: SettledTablePanelProps) {
  const phone = useIsPhone();
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const top = useRef<HTMLDivElement>(null);
  // A phone draws ten cards of a page until asked for the rest; another page or filter starts at ten again.
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const allCards = openedFor === hip4SettledKey(query);

  const answered = read.data && read.data.key === hip4SettledKey(query) ? read.data : null;
  const unknown = answered?.known === false;
  const block = answered?.known ? answered.answer.table : null;
  const data = block?.data ?? null;
  const failed = !answered && read.error !== null && !read.isLoading;
  const pending = !answered && !failed;
  const last = read.last?.table.data ?? null;
  const held = read.last?.glance.data?.results ?? null;
  const rows = data?.rows ?? [];
  const readAt = block?.readAt ?? null;

  const state = block ? blockToPanelState(block) : null;
  // The panel holds its skeleton only before the first answer: after it, a read in progress or failed is said inside,
  // under the controls, which must stay usable.
  const status = read.last === null ? (failed ? "error" : pending ? "loading" : "ready") : state && data ? (state.status === "ready" && read.isStale ? "stale" : state.status) : "ready";

  const set = filtersSet(query);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;
  const first = data && data.total > 0 ? (data.page - 1) * data.size + 1 : 0;
  const turn = (page: number) => {
    onPage(page);
    // The pager is under the rows: the next page is read from its first row. Nothing moves when that is already in view.
    top.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  return (
    <Panel
      id="hip4-settled-list"
      title="Settled markets"
      suffix={data ? (set > 0 && held !== null ? `${resultsText(data.total)} of ${formatCount(held)}` : resultsText(data.total)) : "results held"}
      capture={data && rows.length > 0 ? { filename: "hip4-settled-markets", claim: `${resultsText(data.total)} of HIP-4 outcomes, ${selectionText(query)}.` } : false}
      legend={
        <Legend
          items={[
            { label: "To the second: given by HypeDexer" },
            { label: "“by”: detected, the market was seen gone from Hyperliquid's list and may have settled earlier" },
            ...(rows.some((row) => row.before !== null) ? [{ label: "Last: the market at the last reading before it left", captureHide: true }] : []),
          ]}
          className="max-[760px]:whitespace-normal"
        />
      }
      source={state && data && state.source.length > 0 ? state.source : EXPECTED}
      readAt={data ? readAt : null}
      status={status}
      onRetry={read.refetch}
      skeletonSize={8}
      reserveHeight={420}
    >
      <div ref={top} className="scroll-mt-24">
        <SettledTools query={query} onQuery={onQuery} text={text} onText={onText} onClear={onClear} names={last?.counts ?? null} counts={data?.counts ?? null} phone={phone} />
      </div>
      {pending && <Waiting rows={Math.max(1, last?.rows.length ?? query.size)} />}
      {failed && <Instead text="These results could not be loaded." action={{ label: "Retry", onClick: read.refetch }} />}
      {unknown && <Instead text={`${query.deployer} is not a deployer the service knows.`} action={{ label: "All deployers", onClick: () => onQuery({ deployer: null }) }} />}
      {block && !data && <Instead text="The list could not be read." action={{ label: "Retry", onClick: read.refetch }} />}
      {data && data.total === 0 && <Instead text="No result matches." action={{ label: "Clear the filters", onClick: onClear }} />}
      {data && data.total > 0 && (
        <>
          {phone ? (
            <ul data-settled-cards className="-mx-4">
              {(allCards ? rows : rows.slice(0, PHONE_CARD_LIMIT)).map((row) => (
                <li key={rowId(row)} className="border-t border-border-subtle px-4 py-3">
                  <div className="flex min-w-0 items-start gap-3 text-[14px] leading-5">
                    <span className="min-w-0 flex-1">
                      <ResultMarket row={row} wrap />
                    </span>
                    <b className="shrink-0 font-semibold">{resultText(row.result)}</b>
                  </div>
                  <div className="mono mt-1.5 grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.7fr)] gap-x-3 text-[13px] leading-5">
                    <Value label="Settled, UTC">
                      <InstantCell row={row} readAt={readAt} end={false} />
                    </Value>
                    <Value label="Price">{priceCell(row, false)}</Value>
                    <Value label="Delay">{delayCell(row, false)}</Value>
                  </div>
                </li>
              ))}
              {!allCards && rows.length > PHONE_CARD_LIMIT && (
                <li className="border-t border-border-subtle px-4 pt-3">
                  <button type="button" className={`${pagerButton} w-full justify-center`} onClick={() => setOpenedFor(hip4SettledKey(query))}>
                    {`Show all ${formatCount(rows.length)} rows of this page`}
                  </button>
                </li>
              )}
            </ul>
          ) : (
            <div ref={boxRef} className={WHOLE_IN_IMAGE}>
              <DataTable caption="Settled markets" columns={tableColumns(data, query, readAt, boxWidth)} rows={rows} rowId={rowId} rowHeight={ROW_HEIGHT} captureRows={10} />
            </div>
          )}
        </>
      )}
      {/* The pager stays while a page is read, so the button that asked for it keeps the focus. */}
      {(pending ? read.last !== null : data !== null && data.total > 0) && (
        <nav data-settled-pager data-capture-hide aria-label="Pages of the list" className="mt-3 flex flex-wrap items-center gap-3 text-[12px] leading-4 text-text-secondary">
          <span aria-live="polite">{data ? `Rows ${formatCount(first)} to ${formatCount(first + rows.length - 1)} of ${formatCount(data.total)}` : "Reading the results"}</span>
          <span className="ml-auto flex items-center gap-2">
            <Turn label="Previous" off={!data || data.page <= 1} onClick={() => data && turn(data.page - 1)} />
            <span className="whitespace-nowrap">{data ? `Page ${formatCount(data.page)} of ${formatCount(pages)}` : `Page ${formatCount(query.page)}`}</span>
            <Turn label="Next" off={!data || data.page >= pages} onClick={() => data && turn(data.page + 1)} />
          </span>
        </nav>
      )}
    </Panel>
  );
}

/** One value of a phone's card. */
function Value({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <span className="block font-sans text-[12px] leading-4 text-text-secondary">{label}</span>
      {children}
    </div>
  );
}
