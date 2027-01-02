"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { TrackIcon } from "@/components/socle/panel-icons";
import { formatReadTime, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdExact, truncateAddress } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { useHip4Fills, type Hip4FillRow, type Hip4Fills, type Hip4FillsData } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { useMatchedReadState } from "../../../perpetuals/shared/read";
import { walletHref } from "../../../perpetuals/shared/Wallet";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { priceText } from "../../deployer/labels";
import { Dash, WHOLE_IN_IMAGE } from "../../shared/cells";
import { DeployerName } from "../../shared/DeployerName";
import { MarketLink } from "../../shared/MarketLink";
import { secondsText, sideText, WHY } from "../labels";
import { fillId } from "../model";

const pick = (answer: Hip4Fills) => answer.fills;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: Hip4FillsData) => data.rows.length === 0;

/** The amounts the route can filter on, USDC. */
type Size = "0" | "10" | "100";
const SIZES: ReadonlyArray<{ value: Size; label: string }> = [
  { value: "0", label: "All" },
  { value: "10", label: "$10+" },
  { value: "100", label: "$100+" },
];
/** Rows drawn at first, and added by each "Show more": the read already holds the 50 the route gives. */
const STEP = 15;

const dirText = (row: Hip4FillRow) => (row.dir === null ? row.kind : `${row.dir} ${sideText(row.outcomeSide)}`);
const dirClass = (row: Hip4FillRow) => (row.dir === "Buy" ? "text-up" : row.dir === "Sell" ? "text-down" : "text-text-secondary");
const feeText = (row: Hip4FillRow) => (row.feeUsdc === null ? null : formatUsdExact(row.feeUsdc, 4));
const marketTitle = (row: Hip4FillRow) => row.market?.title ?? `Outcome ${row.outcomeId}`;

/** The market of a line: its title, verbatim, and under it the outcome of a question and who deployed it. */
function MarketOf({ row, wrap = false }: { row: Hip4FillRow; wrap?: boolean }) {
  return (
    <span className="flex min-w-0 flex-col">
      {/* `wrap` is for a phone's card, which has no tip to hold what a cut would hide. */}
      <MarketLink market={row.market} className={cn("leading-[18px]", wrap ? "break-words" : "truncate")} title={row.market === null ? WHY.market.reason : row.market.title}>
        {marketTitle(row)}
      </MarketLink>
      <span data-capture-hide className={cn("text-[12px] leading-4 text-text-secondary", wrap ? "break-words" : "truncate")}>
        {row.market === null ? WHY.market.words : row.market.outcomeName}
        {row.deployer !== null && (
          <>
            {(row.market === null || row.market.outcomeName !== null) && <span aria-hidden> · </span>}
            {row.deployer === "protocol" ? "by the protocol" : <>by <DeployerName deployer={row.deployer} /></>}
          </>
        )}
      </span>
    </span>
  );
}

/** The wallet of a line: its address and the door to its page in the wallet tracker, as an icon. */
function User({ address }: { address: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span title={address} className="mono text-text-secondary">
        {truncateAddress(address)}
      </span>
      <Link href={walletHref(address)} data-capture-hide aria-label={`Open ${truncateAddress(address)} in the wallet tracker`} title="Open in the wallet tracker" className="focus-ring inline-flex h-6 w-6 items-center justify-center rounded-control text-text-secondary transition-colors hover:text-text-primary">
        <TrackIcon />
      </Link>
    </span>
  );
}

const COLUMNS: Array<FitColumn<Hip4FillRow>> = [
  { id: "time", header: "Time, UTC", width: "72px", need: 72, fold: 0, cell: (row) => <span className="mono text-text-secondary" title={formatReadTime(row.time, "stamp")}>{secondsText(row.time)}</span> },
  // The title is what a narrow table cuts first: it keeps this room, and the fee (in the row's tip) leaves instead. An image
  // has no tip to hold a cut title, so it leaves out the fee and the address.
  { id: "market", header: "Market", width: "minmax(220px,2.4fr)", need: 280, fold: 0, cell: (row) => <MarketOf row={row} /> },
  { id: "trade", header: "Trade", width: "minmax(70px,0.6fr)", need: 70, fold: 0, cell: (row) => <span className={cn("whitespace-nowrap font-medium", dirClass(row))}>{dirText(row)}</span> },
  { id: "price", header: "Price", width: "minmax(56px,0.5fr)", need: 56, fold: 1, numeric: true, cell: (row) => priceText(row.px) },
  { id: "size", header: "Contracts", width: "minmax(80px,0.6fr)", need: 80, fold: 0, numeric: true, cell: (row) => formatCount(row.sz) },
  { id: "amount", header: "Amount, USDC", width: "minmax(104px,0.7fr)", need: 104, fold: 2, numeric: true, cell: (row) => formatUsdExact(row.notionalUsdc, 2) },
  { id: "fee", header: "Fee, USDC", width: "minmax(80px,0.6fr)", need: 80, fold: 4, numeric: true, captureHide: true, cell: (row) => feeText(row) ?? <Dash why={WHY.fee} /> },
  { id: "user", header: "User", width: "136px", need: 136, fold: 3, captureHide: true, cell: (row) => <User address={row.user} /> },
];

/** The tip of a line: the figures the narrower tables have no column for. */
function tip(row: Hip4FillRow) {
  return (
    <>
      <TipTitle>{marketTitle(row)}</TipTitle>
      <TipLine>
        <TipFigure label="Trade" value={dirText(row)} />
        <TipFigure label="Price" value={priceText(row.px)} />
      </TipLine>
      <TipLine>
        <TipFigure label="Amount" value={formatUsdExact(row.notionalUsdc, 2)} />
        <TipFigure label="Fee" value={feeText(row) ?? WHY.fee.words} />
      </TipLine>
      <TipLine>
        <TipFigure label="Wallet" value={truncateAddress(row.user)} />
      </TipLine>
    </>
  );
}

/** What the list says about itself: one line per side of a trade, and the interval it missed when there is one. */
function fillsNote(data: Hip4FillsData | null): Array<{ label: string }> {
  const items = [{ label: "One line per user and side: a trade shows twice" }];
  const gap = data?.gap ?? null;
  if (gap) items.push({ label: gap.to === null ? `The live feed is down since ${formatReadTime(gap.from, "clock")}` : `The live feed missed ${formatReadTime(gap.from, "clock")} to ${formatReadTime(gap.to, "clock")}` });
  return items;
}

/**
 * The newest trade lines of the outcome markets, read every 10 s while the panel is mounted (the Report does not mount
 * it, so it reads nothing there). The size filter is the route's own, on the amount; "Show more" reads nothing.
 */
export function FillsPanel() {
  const phone = useIsPhone();
  const [size, setSize] = useState<Size>("0");
  const [shown, setShown] = useState(STEP);
  const min = Number(size);
  const result = useHip4Fills(min);
  // An answer of the previous filter is never shown under the new one.
  const read = useMatchedReadState(result, (answer) => answer.filters.min === min);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.fills.data ?? null;
  const all = data?.rows ?? [];
  const rows = all.slice(0, shown);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = fitColumns(COLUMNS, boxWidth);
  const newest = all.length > 0 ? all[0].time : null;

  // Nothing to show at all (the live feed is off, the read failed or its block was not read): one line, never a tall empty panel.
  const unread = read.data !== null && data === null;
  if (unread || (result.data === null && result.error !== null && !result.isLoading)) {
    return (
      <StatusLine title="Latest fills are not read" action={{ label: "Retry", onClick: result.refetch }}>
        The live feed did not answer. It is asked again by itself.
      </StatusLine>
    );
  }

  return (
    <Panel
      id="hip4-activity-fills"
      title="Latest fills"
      suffix={newest === null ? "newest first" : `newest first, ${formatUtcDay(newest)}`}
      control={
        <span className="flex items-center gap-2">
          <span className="text-[13px] text-text-secondary max-[760px]:sr-only">Amount</span>
          <PanelSegment label="Smallest amount of a fill" options={SIZES} value={size} onChange={setSize} />
        </span>
      }
      live
      capture={{ filename: "hip4-latest-fills", claim: newest === null ? undefined : `The latest HIP-4 fills, up to ${formatReadTime(newest, "stamp")}.` }}
      legend={<Legend items={fillsNote(data)} />}
      emptyLabel={min === 0 ? "No fill since the feed started" : `No fill of $${min} or more in the list`}
      skeletonSize={8}
      reserveHeight={420}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={all}
          rowId={fillId}
          title="Latest fills"
          description="The newest trade lines of the outcome markets, one per user and side."
          card={(row) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <span className="mono block text-[12px] leading-4 text-text-secondary">{secondsText(row.time)}</span>
              <MarketOf row={row} wrap />
              <div className="mt-1.5 grid grid-cols-3 gap-x-3">
                <CardValue label="Trade" words value={<span className={dirClass(row)}>{dirText(row)}</span>} />
                <CardValue label="Price" value={priceText(row.px)} />
                <CardValue label="Amount" value={formatUsdExact(row.notionalUsdc, 2)} />
              </div>
              <p className="mt-1.5 text-[12px] leading-4 text-text-secondary">
                <span className="mono">{formatCount(row.sz)}</span>
                {row.sz === 1 ? " contract · " : " contracts · "}
                <User address={row.user} />
              </p>
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption="Latest fills of the outcome markets" columns={columns} rows={rows} rowId={fillId} rowHeight={38} rowTip={tip} captureRows={10} />
          {all.length > shown && (
            <div data-capture-hide className="flex justify-center pt-2">
              <button type="button" onClick={() => setShown((value) => value + STEP)} className="focus-ring h-8 rounded-control border border-border-subtle px-3 text-[13px] text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary">
                Show more
              </button>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
