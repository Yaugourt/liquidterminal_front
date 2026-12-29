"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell, type RibbonLine } from "@/components/socle/Ribbon";
import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotTokenHead, SpotTokenPage, SpotTokenPair, SpotTokenPairs } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlocksPanel } from "../../../perpetuals/shared/useBlocksPanel";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { BOOK_REASON_TEXT, costCell, depthCell, SPOT_BOOK_LEVELS } from "../../shared/book-cells";
import { LineValue, Missing } from "../../shared/cells";
import { PAIR_CHANGE_REASON, PAIR_PRICE_REASON, TOKEN_VOLUME_REASON } from "../../shared/figure-reasons";
import { amountText, BASIS_LABEL, bookBpText, capReason, isUsdc, moveClass, moveText, priceText, volumeText } from "../../shared/labels";

const pick = (page: SpotTokenPage) => [page.head, page.pairs];
const EXPECTED = ["hyperliquid"] as const;

function priceCell(pair: SpotTokenPair) {
  const reason = PAIR_PRICE_REASON[pair.priceReason ?? "no_context"];
  const change = PAIR_CHANGE_REASON[pair.changeReason ?? "no_context"];
  const lines: RibbonLine[] = [
    { label: "24h change", value: pair.change24h === null ? <Missing word={change.short} reason={change.long} /> : <span className={moveClass(pair.change24h)}>{moveText(pair.change24h)}</span> },
    { label: "Quote", value: <span className="block max-w-[96px] truncate max-[760px]:max-w-[56px]" title={pair.quote.name}>{pair.quote.name}</span> },
  ];
  return <RibbonCell key="price" label="Price" value={pair.price === null ? <NoData reason={reason.long} /> : priceText(pair.price)} lines={lines} />;
}

function volumeCell(head: SpotTokenHead, pair: SpotTokenPair) {
  const reason = TOKEN_VOLUME_REASON[head.volumeReason ?? "no_context"];
  return (
    <RibbonCell
      key="volume"
      label="Volume, 24h"
      href="/spot/markets"
      value={head.volume24h === null ? <NoData reason={reason.long} /> : volumeText(head.volume24h)}
      lines={[
        ...(!isUsdc(pair.quote) && pair.volumeQuote !== null ? [{ label: `In ${pair.quote.name}`, value: amountText(pair.volumeQuote) }] : []),
        { label: head.basePairs === 1 ? "Pair" : "Pairs", value: formatCount(head.basePairs) },
      ]}
    />
  );
}

/** Spread, depth and cost of the pair shown, from the books copy and dated by the read of its book; the live ladder repeats none. */
function bookCell(pair: SpotTokenPair, rules: SpotTokenPairs["rules"], phone: boolean) {
  const { book } = pair;
  const full = { orderUsd: rules.orderUsd, bandBp: rules.bandBp, levels: SPOT_BOOK_LEVELS };
  const label = book.readAt === null ? "Spread" : `Spread, read ${formatUtcClock(book.readAt)} UTC`;
  if (book.reason !== null) {
    const reason = BOOK_REASON_TEXT[book.reason];
    return <RibbonCell key="book" label={label} value={<NoData reason={reason.long} />} lines={[{ label: "Book", value: reason.short }]} />;
  }
  return (
    <RibbonCell
      key="book"
      label={label}
      value={book.spreadBp === null ? <NoData reason="The book gives no spread" /> : `${bookBpText(book.spreadBp)} bp`}
      lines={[
        // A phone has no room for the word beside the figure and its mark: the band says what it is.
        { label: `${phone ? "" : "Depth "}±${formatCount(rules.bandBp)} bp`, value: depthCell(book, full) },
        { label: `Cost $${formatCount(rules.orderUsd / 1000)}K`, value: book.costBp === null ? costCell(book, full) : <>{costCell(book, full)} bp</> },
      ]}
    />
  );
}

function capCell(head: SpotTokenHead) {
  const reason = capReason(head.marketCap);
  const usd = head.marketCap.usd;
  return (
    <RibbonCell
      key="cap"
      label="Market cap"
      value={usd === null ? <NoData reason={reason?.long ?? "The market cap is not computed"} /> : formatUsdFigure(usd)}
      lines={[{ label: reason ? "Why none" : "Basis", value: <LineValue className="max-[760px]:w-[64px]">{reason ? reason.short : BASIS_LABEL.verified}</LineValue> }]}
    />
  );
}

/** The figures of the token now: price, volume, book and market cap of the pair shown. */
export function NowPanel({ read, pair }: { read: ReadState<SpotTokenPage>; pair: SpotTokenPair | null }) {
  const phone = useIsPhone();
  const state = useBlocksPanel(read, pick, EXPECTED);
  const head = read.data?.head.data ?? null;
  const rules = read.data?.pairs.data?.rules ?? null;
  const cells = [...(pair ? [priceCell(pair)] : []), ...(head && pair ? [volumeCell(head, pair)] : []), ...(pair && rules ? [bookCell(pair, rules, phone)] : []), ...(head ? [capCell(head)] : [])];
  const price = pair && pair.price !== null ? `${pair.base.name} trades at ${priceText(pair.price)} ${pair.quote.name}` : null;
  const claim = price && head && head.volume24h !== null ? `${price}, with ${volumeText(head.volume24h)} of spot volume over 24 hours.` : (price ?? undefined);

  return (
    <Panel
      id="spot-token-now"
      title={pair && pair.name.length <= 16 ? pair.name : "Now"}
      suffix={pair && pair.name.length <= 16 ? "now" : undefined}
      capture={{ filename: "spot-token-now", claim }}
      flush
      skeleton="kpis"
      skeletonSize={4}
      reserveHeight={150}
      legend={<Legend items={[{ label: "Price: mid of the pair's book" }, { label: "Change: mark against mark" }]} />}
      {...state}
    >
      {/* An image is narrower than the page: four cells in a row would run into one another, so it takes two by two.
          The rules between the cells stop short of the notes under them. */}
      {cells.length > 0 && (
        <div className="pb-3 [[data-capture-frame]_&_[data-ribbon]]:!grid-cols-2 [[data-capture-frame]_&_[data-ribbon]>:nth-child(3)]:!border-l-0 [[data-capture-frame]_&_[data-ribbon]>:nth-child(3)]:!pl-0">
          <Ribbon count={cells.length}>{cells}</Ribbon>
        </div>
      )}
    </Panel>
  );
}
