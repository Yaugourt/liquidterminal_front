import type { Hip4ListedMarket } from "@/services/hip4";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { NO_CLOSE_DATE, priceText, priceWhy } from "../deployer/labels";
import { ageOf, priceTip } from "../deployer/panels/cells";
import { Dash, stack } from "../shared/cells";
import { DeployerName } from "../shared/DeployerName";
import { MarketLink } from "../shared/MarketLink";
import { categoryText, closeKeyText, closesText, collateralText, contractsText, untilText } from "../shared/labels";
import { WHY } from "./labels";
import { shownPrice } from "./model";

/** The cells of a market, the same in the list and on a phone's card. */

/**
 * The market of a row: its title (third-party DATA, verbatim, in a cell of its own), written whole on as many lines as it
 * needs, so it can be read on a touch screen too. Under it the state of a market that is not live, its category, its
 * deployer (left out while one deployer is chosen: every row would say the same) and how many outcomes it holds.
 */
export function ListedMarketName({ row, deployer }: { row: Hip4ListedMarket; deployer: boolean }) {
  return (
    <span className="flex w-full min-w-0 flex-col">
      {/* An image has rows of one line: it keeps the title alone, cut to its column. */}
      <MarketLink market={row} data-row-title className="break-words leading-[18px] [[data-capture-frame]_&]:truncate" title={row.title}>
        {row.title}
      </MarketLink>
      <span data-capture-hide data-row-sub className="break-words text-[12px] leading-4 text-text-secondary">
        {row.status === "awaiting" && (
          <>
            <b data-row-state className="font-medium text-text-primary">Awaiting settlement</b>
            <span aria-hidden> · </span>
          </>
        )}
        {categoryText(row.category)}
        {deployer && (
          <>
            <span aria-hidden> · </span>
            {row.deployer === "protocol" ? "by the protocol" : <>by <DeployerName deployer={row.deployer} /></>}
          </>
        )}
        {row.kind === "question" && (
          <>
            <span aria-hidden> · </span>
            {`${row.outcomeCount} outcomes`}
          </>
        )}
      </span>
    </span>
  );
}

/**
 * The last price of a row, worded as on a deployer's page: what the last trade paid and, under it, the outcome it priced
 * (for a question) and the trade's age at the read. A market past its closing time shows none. An image has rows of one
 * line: the outcome stands before its price there, without the age.
 */
export function ListedPriceCell({ row, readAt, end = true }: { row: Hip4ListedMarket; readAt: number | null; end?: boolean }) {
  const value = shownPrice(row);
  if (value === null) return <Dash why={row.status === "awaiting" ? WHY.afterClose : priceWhy(row.price)} end={end} />;
  const { outcomeName } = row.price;
  const age = ageOf(row, readAt);
  return (
    // The box takes the column's width and never sets it: a long outcome name wraps instead of widening the column.
    <span className={cn("flex w-full min-w-0 flex-col [contain:inline-size] [[data-capture-frame]_&]:flex-row-reverse [[data-capture-frame]_&]:items-baseline [[data-capture-frame]_&]:gap-1.5", end ? "items-end text-right" : "items-start")} title={priceTip(row, value)}>
      <span className="mono leading-[18px]">{priceText(value)}</span>
      <span className={cn("flex max-w-full flex-wrap gap-x-1 font-sans text-[12px] leading-4 text-text-secondary [[data-capture-frame]_&]:min-w-0 [[data-capture-frame]_&]:flex-nowrap", end && "justify-end")}>
        {outcomeName !== null && (
          <span className="min-w-0 break-words [[data-capture-frame]_&]:truncate">
            {outcomeName}
            {/* The separator stays on the name's line when the age goes under it. */}
            {age !== null && <span data-capture-hide> ·</span>}
          </span>
        )}
        {age !== null && <span data-capture-hide className="whitespace-nowrap">{age}</span>}
      </span>
    </span>
  );
}

/** The price on a line of its own, for a phone's card: the figure, the outcome's name in full and the trade's age. */
export function ListedPriceLine({ row, readAt }: { row: Hip4ListedMarket; readAt: number | null }) {
  const value = shownPrice(row);
  const why = row.status === "awaiting" ? WHY.afterClose : priceWhy(row.price);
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
          {[row.price.outcomeName, ageOf(row, readAt)].filter(Boolean).map((part) => ` · ${part}`).join("")}
        </>
      )}
    </p>
  );
}

export const contractsCell = (row: Hip4ListedMarket, end = true) =>
  row.contracts24h === null ? <Dash why={WHY.contracts} end={end} /> : <span title={`${formatCount(row.contracts24h)} contracts`}>{contractsText(row.contracts24h)}</span>;

export const collateralCell = (row: Hip4ListedMarket, end = true) =>
  row.collateralUsdc === null ? <Dash why={WHY.collateral} end={end} /> : <span title={`${formatCount(row.collateralUsdc)} USDC`}>{collateralText(row.collateralUsdc)}</span>;

/**
 * When a market closes: the UTC day and time (the header says UTC) and, under it, how long from the read, or how long ago
 * for a market awaiting its result. An image has rows of one line: it keeps the date, or the words that say it passed.
 */
export function ListedCloses({ row, readAt, end = false }: { row: Hip4ListedMarket; readAt: number | null; end?: boolean }) {
  if (row.closesAt === null || row.closesKey === null) return <Dash why={NO_CLOSE_DATE} end={end} />;
  const awaiting = row.status === "awaiting";
  const span = readAt === null ? null : awaiting ? `${untilText(readAt, row.closesAt)} ago` : `in ${untilText(row.closesAt, readAt)}`;
  return (
    <span data-close className={stack(end)} title={`Closes at ${closesText(row.closesAt, readAt)} UTC. The date used is the market's ${closeKeyText(row.closesKey)}.`}>
      {/* A card is a third of a phone wide: a date with its year goes on two lines there. */}
      <span data-capture-hide={awaiting || undefined} className={cn("mono leading-[18px]", end && "whitespace-nowrap")}>
        {closesText(row.closesAt, readAt)}
      </span>
      {span !== null && (
        <span data-capture-hide className="whitespace-nowrap font-sans text-[12px] leading-4 text-text-secondary">
          {span}
        </span>
      )}
      {awaiting && <span className="hidden whitespace-nowrap font-sans text-[12px] [[data-capture-frame]_&]:inline">awaiting settlement</span>}
    </span>
  );
}
