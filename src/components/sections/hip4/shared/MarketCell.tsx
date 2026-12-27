import type { Hip4MarketRow } from "@/services/hip4";
import { cn } from "@/lib/utils";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { DeployerName } from "./DeployerName";
import { MarketLink } from "./MarketLink";
import { categoryText, closesText, closeKeyText, REASON, untilText } from "./labels";

/**
 * The market of a row: its title (third-party DATA, verbatim and escaped, in a cell of its own, cut with an ellipsis only
 * on screen with its full text in the tip) and, under it, its category, its deployer ("by fox", "by the protocol" for the
 * protocol's own recurring markets) and how many outcomes it holds. The title is the door to the market's page, the
 * deployer's name the door to the deployer's.
 */
export function MarketCell({ row, wrap = false }: { row: Hip4MarketRow; wrap?: boolean }) {
  return (
    <span className="flex min-w-0 flex-col">
      {/* `wrap` is for a phone's card, which has no tip to hold what a cut would hide. */}
      <MarketLink market={row} className={cn("leading-[18px]", wrap ? "break-words" : "truncate")} title={row.title}>
        {row.title}
      </MarketLink>
      {/* An image has rows of one line: it keeps the title alone. */}
      <span data-capture-hide className={cn("text-[12px] leading-4 text-text-secondary", wrap ? "break-words" : "truncate")}>
        {categoryText(row.category)}
        <span aria-hidden> · </span>
        {/* "by fox" reads as a deployer; a bare "fox" next to the category read as a second category. */}
        {row.deployer === "protocol" ? "by the protocol" : <>by <DeployerName deployer={row.deployer} /></>}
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
 * The title of a market on paper: the market's own words (third-party DATA, verbatim and escaped) on up to two lines, so a
 * sheet reads it whole where a screen row would cut it; the full text stays in the tip for the rare title longer than that.
 */
export function MarketTitle({ row }: { row: Hip4MarketRow }) {
  return (
    <MarketLink market={row} className="line-clamp-2 min-w-0 whitespace-normal break-words leading-[18px]" title={row.title}>
      {row.title}
    </MarketLink>
  );
}

/**
 * When a market closes: the UTC day and time (the header says UTC), and with `until` the span from the read under it. The
 * tip names the key of the description the time was read from; a market with no key shows the no-data mark with its reason,
 * never a typed dash and never 0.
 */
export function ClosesCell({ row, readAt, until = false }: { row: Hip4MarketRow; readAt: number | null; until?: boolean }) {
  if (row.closesAt === null || row.closesKey === null) return <NoData reason={REASON.closes} />;
  const tip = `Closes at ${closesText(row.closesAt, readAt)} UTC. The date used is the market's ${closeKeyText(row.closesKey)}.`;
  const awaiting = row.status === "awaiting";
  // An image has rows of one line: it keeps the date, or the words that say the date has passed.
  const sub = awaiting ? "awaiting settlement" : until && readAt !== null ? `in ${untilText(row.closesAt, readAt)}` : null;
  return (
    <span className="flex min-w-0 flex-col" title={tip}>
      <span data-capture-hide={awaiting || undefined} className="mono truncate leading-[18px]">{closesText(row.closesAt, readAt)}</span>
      {sub !== null && (
        <span data-capture-hide={!awaiting || undefined} className="truncate text-[12px] leading-4 text-text-secondary">
          {sub}
        </span>
      )}
    </span>
  );
}
