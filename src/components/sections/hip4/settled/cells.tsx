import type { Hip4SettledRow } from "@/services/hip4";
import { cn } from "@/lib/utils";
import { Dash, stack, Words } from "../shared/cells";
import { DeployerName } from "../shared/DeployerName";
import { MarketLink } from "../shared/MarketLink";
import { categoryText, collateralText, contractsText } from "../shared/labels";
import { closedText, delayWhy, instantText, KIND_TEXT, priceFigure, resultText, rowTitle, spanText, WHY } from "./labels";

/** The cells of a settled result, the same in the list and on a phone's card. */

/** What the market held at its last reading before it left the list; null when it was never seen open or nothing was read. */
function beforeText({ before }: Hip4SettledRow): string | null {
  if (before === null) return null;
  // Short: the line has to fit its column whole at 1024 px.
  const parts = [
    before.contracts24h === null ? null : `${contractsText(before.contracts24h)} contracts 24h`,
    before.collateralUsdc === null ? null : `${collateralText(before.collateralUsdc)} locked`,
  ].filter(Boolean);
  return parts.length === 0 ? null : `last: ${parts.join(", ")}`;
}

/**
 * The market of a result: the outcome's name when its market holds several (the question's title is then its context),
 * else the title. Under it only what sets the row apart: a category other than the protocol's recurring markets, a
 * deployer other than the protocol (or that nothing says who it is), and the market's figures before it left the list.
 */
export function ResultMarket({ row, wrap = false, closes = null }: { row: Hip4SettledRow; wrap?: boolean; closes?: string | null }) {
  const main = row.outcomeName ?? rowTitle(row);
  const before = beforeText(row);
  const deployed = row.deployer === null ? "deployer not known" : row.deployer !== "protocol" ? `by ${row.deployer}` : null;
  // The whole sub-line in words, for its tip: a narrow column cuts it on screen.
  const tip = [row.outcomeName !== null ? rowTitle(row) : null, row.category !== null && row.category !== "recurring" ? categoryText(row.category) : null, deployed, closes === null ? null : `closed ${closes}`, before]
    .filter((part) => part !== null)
    .join(" · ");
  const parts = [
    row.outcomeName !== null ? <span key="title">{rowTitle(row)}</span> : null,
    row.category !== null && row.category !== "recurring" ? <span key="category">{categoryText(row.category)}</span> : null,
    row.deployer === null ? <span key="deployer">deployer not known</span> : row.deployer !== "protocol" ? <span key="deployer">by <DeployerName deployer={row.deployer} /></span> : null,
    closes === null ? null : <span key="closes">{`closed ${closes}`}</span>,
    before === null ? null : <span key="before">{before}</span>,
  ].filter((part) => part !== null);
  return (
    <span className="flex min-w-0 flex-col">
      {/* `wrap` is for a phone's card, which has no tip to hold what a cut would hide. */}
      <MarketLink market={row.market} data-row-title className={cn("leading-[18px]", wrap ? "break-words" : "truncate")} title={row.title === null && row.outcomeName === null ? WHY.title : main}>
        {main}
      </MarketLink>
      {parts.length > 0 && (
        // An image has rows of one line: it keeps the title alone.
        <span data-capture-hide data-row-sub title={wrap ? undefined : tip} className={cn("text-[12px] leading-4 text-text-secondary", wrap ? "break-words" : "truncate")}>
          {parts.map((part, index) => (
            <span key={index}>
              {index > 0 && <span aria-hidden> · </span>}
              {part}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

export function ResultCell({ row, end = true }: { row: Hip4SettledRow; end?: boolean }) {
  return (
    <span className={stack(end)}>
      <Words>{resultText(row.result)}</Words>
      {row.result.kind === "fraction" && <span className="font-sans text-[12px] text-text-tertiary">{KIND_TEXT.fraction.toLowerCase()}</span>}
    </span>
  );
}

/** The instant of a result: to the second from the data provider, or "by" a minute in the quiet ink when only detected. */
export function InstantCell({ row, readAt, end = true }: { row: Hip4SettledRow; readAt: number | null; end?: boolean }) {
  const { main, sub } = instantText(row, readAt);
  return (
    <span className={stack(end)} data-instant={row.settledAtSource}>
      <span className={cn("whitespace-nowrap", sub !== null && "text-text-secondary")}>{main}</span>
      {sub !== null && (
        <span data-capture-hide className={cn("font-sans text-[12px] text-text-tertiary", end ? "whitespace-nowrap" : "whitespace-normal")}>
          {sub}
        </span>
      )}
    </span>
  );
}

export const priceCell = (row: Hip4SettledRow, end = true) => (row.settlementPrice === null ? <Dash why={WHY.price} end={end} /> : <span>{priceFigure(row.settlementPrice)}</span>);

export const closesCell = (row: Hip4SettledRow, readAt: number | null, end = true) => closedText(row, readAt) ?? <Dash why={WHY.closes} end={end} />;

export const delayCell = (row: Hip4SettledRow, end = true) => (row.delayMs === null ? <Dash why={delayWhy(row)} end={end} /> : <span>{spanText(row.delayMs)}</span>);
