import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotBookRow, SpotMarketsBooks } from "@/services/spot";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { Missing, Tag } from "./cells";
import { bookBpText } from "./labels";

/**
 * What an order book says, as cells: the spread, the depth within the band and the cost of the test order. Every page that
 * shows a book writes it with these, so one pair reads the same everywhere.
 */

/** The rules a book is read with, as the cells say them. */
export type BookRules = Pick<SpotMarketsBooks["rules"], "levels" | "orderUsd" | "bandBp">;
/** The levels the books copy reads on a side (`rules.levels` of `/spot/markets`), for a route that does not repeat it. */
export const SPOT_BOOK_LEVELS = 20;
/** The book part of a row, whatever the page that holds it. */
export type BookFigures = Pick<SpotBookRow, "reason" | "spreadBp" | "depthUsd" | "depthAtLeast" | "depthReason" | "costBp" | "costReason">;

export const BOOK_REASON_TEXT: Readonly<Record<NonNullable<BookFigures["reason"]>, { short: string; long: string }>> = {
  not_read: { short: "not read", long: "The book of this pair is not read yet" },
  read_failed: { short: "read failed", long: "The last read of this book failed" },
  no_two_sides: { short: "no two sides", long: "The book has no best bid under its best ask" },
};

/** The words of a cost that cannot be given: the short ones of the cell, the sentence of its tip. */
export const costMissingText = (reason: NonNullable<BookFigures["costReason"]>, rules: BookRules): { short: string; long: string } =>
  reason === "beyond_levels_read"
    ? { short: `> ${formatCount(rules.levels)} levels`, long: `The ${formatCount(rules.levels)} levels read on a side cannot absorb an order of $${formatCount(rules.orderUsd)}` }
    : { short: "book too small", long: `A whole side of the book holds less than $${formatCount(rules.orderUsd)}` };

export const noDepthText = (rules: BookRules) => `No order within ${formatCount(rules.bandBp)} bp of the mid price`;
export const atLeastText = (rules: BookRules) => `The ${formatCount(rules.levels)} levels read stop inside the band: the depth is at least this`;

/** The spread. A pair whose book is not held says why here, once: its other cells are bare dashes. */
export function spreadCell(book: BookFigures) {
  if (book.reason !== null) return <Missing word={BOOK_REASON_TEXT[book.reason].short} reason={BOOK_REASON_TEXT[book.reason].long} />;
  return book.spreadBp === null ? <NoData reason="The book gives no spread" /> : bookBpText(book.spreadBp);
}

const unread = (book: BookFigures, what: string) => <NoData reason={book.reason === null ? `The book gives no ${what}` : BOOK_REASON_TEXT[book.reason].long} />;

/** The dollars resting within the band. A true 0 says why beside it; a floor carries its mark. */
export function depthCell(book: BookFigures, rules: BookRules) {
  if (book.depthUsd === null) return unread(book, "depth");
  if (book.depthReason === "no_order_in_band") {
    return (
      <span className="inline-flex flex-wrap items-baseline gap-x-1.5" title={noDepthText(rules)}>
        <span>{formatUsdFigure(book.depthUsd)}</span>
        <span className="font-sans text-[12px] font-normal leading-4 text-text-secondary">{`none in ${formatCount(rules.bandBp)} bp`}</span>
      </span>
    );
  }
  if (!book.depthAtLeast) return formatUsdFigure(book.depthUsd);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>{formatUsdFigure(book.depthUsd)}</span>
      <span className="font-sans font-normal">
        <Tag title={atLeastText(rules)}>min</Tag>
      </span>
    </span>
  );
}

/** The worse of a buy and a sell of the test order, or the mark that says why there is none. */
export function costCell(book: BookFigures, rules: BookRules) {
  if (book.costBp !== null) return bookBpText(book.costBp);
  if (book.costReason === null) return unread(book, "cost");
  const text = costMissingText(book.costReason, rules);
  return (
    <span className="font-sans font-normal">
      <Tag title={text.long}>{text.short}</Tag>
    </span>
  );
}
