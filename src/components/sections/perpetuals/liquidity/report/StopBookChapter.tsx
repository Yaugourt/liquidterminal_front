"use client";

import { ReportChapter } from "@/components/socle/ReportSheet";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { SOURCES } from "@/components/socle/sources";
import { formatMarketPrice } from "@/lib/formatters/numberFormatting";
import { readNote, ReportFigure, ReportTable } from "../../shared/report-parts";
import { StopBars, StopKeys } from "../panels/StopBookPanel";
import { largestLevel, levelPrice, reachText, usdText, withinUsd, type ReadBook } from "../stop-book";

const COLUMNS: DataTableColumn<ReadBook>[] = [
  { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (book) => book.coin },
  { id: "sell", header: "Sell stops", width: "88px", numeric: true, cell: (book) => usdText(withinUsd(book.data, "sell")) },
  { id: "buy", header: "Buy stops", width: "88px", numeric: true, cell: (book) => usdText(withinUsd(book.data, "buy")) },
  { id: "price", header: "Price", width: "88px", numeric: true, cell: (book) => formatMarketPrice(book.data.price) },
  {
    id: "largest",
    header: "Largest level",
    width: "104px",
    numeric: true,
    cell: (book) => {
      const level = largestLevel(book.data);
      return level ? levelPrice(book.data, level) : "";
    },
  },
];

export const STOP_BOOK_ANCHOR = "report-stop-book";

/** The sentence of the finding, from the first market that has a book. */
export function stopBookFinding(books: readonly ReadBook[]): string | null {
  const book = books[0];
  if (!book) return null;
  return `${book.coin} has ${usdText(withinUsd(book.data, "sell"))} of stop orders to sell and ${usdText(withinUsd(book.data, "buy"))} to buy within ${reachText(book.data)} of its price`;
}

/** The oldest of the reads: the books of the three markets are not read at one moment. */
const oldestRead = (books: readonly ReadBook[]) => books.reduce<number | null>((oldest, book) => (book.readAt === null || (oldest !== null && oldest <= book.readAt) ? oldest : book.readAt), null);

export const stopBookSource = (books: readonly ReadBook[]) => `${SOURCES.hypedexer.label}, the stop orders placed in the last 7 days and not yet triggered of ${books.map((book) => book.coin).join(", ")}, set around Hyperliquid's mark price${readNote(oldestRead(books))}.`;

/** `source` is its number in the list. Where the stop orders of each market read wait. */
export function StopBookChapter({ books, source, n, table }: { books: readonly ReadBook[]; source: number; n: number; table: number }) {
  const title = stopBookFinding(books);
  if (!title) return null;
  const first = books[0];
  return (
    <ReportChapter
      id={STOP_BOOK_ANCHOR}
      n={n}
      subject="Stop orders"
      title={title}
      figure={
        <ReportFigure label={`Table ${table}`} caption="Stop orders not yet triggered, by market" note={`Dollars are size at the trigger price, within ${reachText(first.data)} of the price of each read. The bars are those of ${first.coin}. Source ${source}.`}>
          <div>
            <StopBars coin={first.coin} data={first.data} height={220} every={10} />
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-4 text-text-secondary">
              <StopKeys />
            </div>
          </div>
          <ReportTable caption="Stop orders by market" columns={COLUMNS} rows={books} rowId={(book) => book.coin} />
        </ReportFigure>
      }
    >
      <p>Orders that close a whole position give no size and are in no figure here. An order can be cancelled or moved at any time, and a level with many stops is not a forecast of the price.</p>
    </ReportChapter>
  );
}
