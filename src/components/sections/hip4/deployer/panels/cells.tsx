import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { Hip4DeployerMarket } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { Dash } from "../../shared/cells";
import { ClosesCell } from "../../shared/MarketCell";
import { MarketLink } from "../../shared/MarketLink";
import { categoryText, closesText, untilText } from "../../shared/labels";
import { ageText, NO_CLOSE_DATE, priceText, priceWhy } from "../labels";
import { lastPrice } from "../model";

/** What a market is, under its title: its category and, for a question, how many outcomes it holds. */
export const kindLine = (row: Hip4DeployerMarket): string => `${categoryText(row.category)}${row.kind === "question" ? ` · ${row.outcomeCount} outcomes` : ""}`;

/** The market of a row: its title (third-party DATA, verbatim, in a cell of its own) and, under it, its category and outcomes. */
export function TitleCell({ row }: { row: Hip4DeployerMarket }) {
  return (
    <span className="flex min-w-0 flex-col">
      <MarketLink market={row} className="truncate leading-[18px]" title={row.title}>
        {row.title}
      </MarketLink>
      {/* An image has rows of one line: it keeps the title alone. */}
      <span data-capture-hide className="truncate text-[12px] leading-4 text-text-secondary">
        {kindLine(row)}
      </span>
    </span>
  );
}

/** What the tip of a price says: the outcome, the trade's own figure and time, and which side it was on. */
export function priceTip(row: Pick<Hip4DeployerMarket, "price">, value: number): string {
  const { at, outcomeName, complement } = row.price;
  const when = at === null ? "" : ` on ${formatUtcDay(at)} at ${formatUtcClock(at)} UTC`;
  return `${outcomeName === null ? "" : `${outcomeName}: `}last trade ${value}${when}${complement ? ", taken from the No side (one minus its price)" : ""}`;
}

/** The age of the last trade as the page writes it (`4 min old`), or null when the answer does not say when. */
export const ageOf = (row: Pick<Hip4DeployerMarket, "price">, readAt: number | null): string | null => (row.price.at !== null && readAt !== null ? `${ageText(row.price.at, readAt)} old` : null);

/**
 * The last price on a line of its own, for a phone: the figure, the outcome's name in full and the trade's age, or the
 * dash with its reason in words.
 */
export function PriceLine({ row, readAt }: { row: Hip4DeployerMarket; readAt: number | null }) {
  const value = lastPrice(row.price);
  const why = priceWhy(row.price);
  const age = ageOf(row, readAt);
  return (
    <p data-price-line className="mt-1.5 break-words text-[12px] leading-4 text-text-secondary">
      {"Last price "}
      {value === null ? (
        <>
          <NoData reason={why.reason} />
          {` ${why.words}`}
        </>
      ) : (
        <>
          <b className="mono text-[14px] font-medium text-text-primary">{priceText(value)}</b>
          {[row.price.outcomeName, age].filter(Boolean).map((part) => ` · ${part}`).join("")}
        </>
      )}
    </p>
  );
}

/**
 * The last price of a row: what the last trade paid and, under it, the outcome it priced (for a question) and the trade's
 * age at the read. The age is written, not left to a tip, so a touch screen shows it too. An image has rows of one line:
 * the outcome stands before its price there, without the age. The box takes the column's width and never sets it, so a
 * long outcome name is cut in its column instead of pushing the figure out of line.
 */
export function PriceCell({ row, readAt, end = true }: { row: Hip4DeployerMarket; readAt: number | null; end?: boolean }) {
  const value = lastPrice(row.price);
  if (value === null) return <Dash why={priceWhy(row.price)} end={end} />;
  const { outcomeName } = row.price;
  const age = ageOf(row, readAt);
  return (
    <span className={`flex w-full min-w-0 flex-col [contain:inline-size] [[data-capture-frame]_&]:flex-row-reverse [[data-capture-frame]_&]:items-baseline [[data-capture-frame]_&]:gap-1.5 ${end ? "items-end" : "items-start"}`} title={priceTip(row, value)}>
      <span className="mono leading-[18px]">{priceText(value)}</span>
      <span className="flex min-w-0 max-w-full gap-1 font-sans text-[12px] leading-4 text-text-secondary">
        {outcomeName !== null && <span className="min-w-0 truncate">{outcomeName}</span>}
        {age !== null && <span data-capture-hide className="shrink-0 whitespace-nowrap">{outcomeName !== null ? `· ${age}` : age}</span>}
      </span>
    </span>
  );
}

/** The closing of a market in a card, a third of a phone wide: nothing is cut there, a date with its year goes on two lines instead. */
export function CloseValue({ row, readAt }: { row: Hip4DeployerMarket; readAt: number | null }) {
  if (row.closesAt === null || row.closesKey === null) return <Dash why={NO_CLOSE_DATE} end={false} />;
  const sub = row.status === "awaiting" ? "awaiting settlement" : readAt !== null ? `in ${untilText(row.closesAt, readAt)}` : null;
  return (
    <span data-close className="flex min-w-0 flex-col whitespace-normal">
      <span className="mono text-[13px] leading-5">{closesText(row.closesAt, readAt)}</span>
      {sub !== null && <span className="font-sans text-[12px] font-normal leading-4 text-text-secondary">{sub}</span>}
    </span>
  );
}

/** When a market closes, or a dash that says its description gives no date. "Awaiting settlement" is the back's word. */
export function CloseCell({ row, readAt }: { row: Hip4DeployerMarket; readAt: number | null }) {
  if (row.closesAt === null || row.closesKey === null) return <Dash why={NO_CLOSE_DATE} end={false} />;
  return <ClosesCell row={row} readAt={readAt} until />;
}
