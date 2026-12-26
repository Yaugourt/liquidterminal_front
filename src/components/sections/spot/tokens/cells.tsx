import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { SpotTokensRow } from "@/services/spot";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { AddressLink, BridgeMark, Missing } from "../shared/cells";
import { amountText, BASIS_LABEL, capReason, dayText, LIST_NOT_AVAILABLE, priceText, shareText, volumeText } from "../shared/labels";
import { basisOf } from "./model";

/**
 * The cells of a token, shared by the tables, the phone cards and the Report of the Tokens tab. A reason is written once
 * per row: the cell that carries the figure most about it says it, the others are bare dashes with it in their tip.
 */

export function TokenCell({ row, mark }: { row: SpotTokensRow; mark: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="truncate" title={row.fullName ? `${row.name}: ${row.fullName}` : row.name}>
        {row.name}
      </span>
      <span className="mono shrink-0 text-[12px] text-text-tertiary" title={`Token number ${row.index}, id ${row.tokenId}`}>
        {`#${row.index}`}
      </span>
      {mark && <BridgeMark />}
    </span>
  );
}

const NO_CONTEXT = { short: "not read", long: "Hyperliquid's reading says nothing of this token" };
const NO_PAIR = { short: "no pair", long: "This token is in no pair" };
const QUOTE_ONLY = { short: "quote only", long: "This token is only the quote of its pairs: volume, price and supply are those of a base token" };

const VOLUME_REASON = { no_pair: NO_PAIR, quote_only: QUOTE_ONLY, no_context: NO_CONTEXT, unpriced_quote: { short: "quote not priced", long: "The quote tokens of its pairs have no price against USDC" } } as const;
const PRICE_REASON = {
  no_pair: NO_PAIR,
  quote_only: QUOTE_ONLY,
  no_context: NO_CONTEXT,
  no_usdc_pair: { short: "no USDC pair", long: "No pair of this token is quoted in USDC" },
  no_mid: { short: "no price", long: "No price: the book has no best bid and ask" },
} as const;
const SUPPLY_REASON = { no_pair: NO_PAIR, quote_only: QUOTE_ONLY, no_context: NO_CONTEXT, placeholder_supply: { short: "no supply limit", long: "The supply is the technical maximum Hyperliquid writes when no limit is set" } } as const;

/** True when the volume cell already says why this other figure is not there. */
const saidByVolume = (row: SpotTokensRow, reason: string) => row.volumeReason === reason;

export function volumeValue(row: SpotTokensRow) {
  if (row.volume24h !== null) return volumeText(row.volume24h);
  const reason = VOLUME_REASON[row.volumeReason ?? "no_context"];
  return <Missing word={reason.short} reason={reason.long} />;
}

/** The mid price of the USDC pair. A token with no trade shows it in grey. */
export function priceValue(row: SpotTokensRow) {
  if (row.price === null) {
    const code = row.priceReason ?? "no_context";
    const reason = PRICE_REASON[code];
    // The supply basis says "no price" for a base token; the volume says the reasons it shares.
    const said = saidByVolume(row, code) || basisOf(row) === "no_price";
    return said ? <NoData reason={reason.long} /> : <Missing word={reason.short} reason={reason.long} />;
  }
  const idle = row.volume24h === 0;
  return (
    <span title={idle ? "No trade in 24 hours. Mid price of the USDC pair" : "Mid price of the USDC pair"} className={idle ? "text-text-tertiary" : undefined}>
      {priceText(row.price)}
    </span>
  );
}

export function supplyValue(row: SpotTokensRow) {
  if (row.supply === null) {
    const code = row.supplyReason ?? "no_context";
    const reason = SUPPLY_REASON[code];
    const said = saidByVolume(row, code) || basisOf(row) === code;
    return said ? <NoData reason={reason.long} /> : <Missing word={reason.short} reason={reason.long} />;
  }
  return (
    <span title={row.bridged ? "The supply of the asset this token mirrors, not what circulates" : "Circulating supply, as Hyperliquid gives it"} className={row.bridged ? "text-text-tertiary" : undefined}>
      {amountText(row.supply)}
    </span>
  );
}

/** The words of the reason a market cap is not shown, for the tips. */
const capReasonText = (row: SpotTokensRow) => capReason({ usd: row.marketCap, reason: row.capReason, largestHolderShare: row.holderShare })?.long ?? "The market cap is not computed";

/** The cell of the market cap column: the figure, else a dash (the supply basis beside it says why). */
export const capValue = (row: SpotTokensRow) => (row.marketCap === null ? <NoData reason={capReasonText(row)} /> : formatUsdFigure(row.marketCap));

/** A cell of two lines on screen is one line in a Capture image, whose rows are lower. */
export const WRAPS = "min-w-0 whitespace-normal text-[13px] leading-4 [[data-capture-frame]_&]:whitespace-nowrap";

const NOT_BASE = "No pair has this token as its base: it has no supply basis";

/**
 * The words of what a market cap stands on. `floor` is the volume holder lists are read from: under it a row never speaks
 * of a list to come.
 */
export function basisWords(row: SpotTokensRow, floor: number | null): string | null {
  const basis = basisOf(row);
  if (basis === null) return null;
  if (basis === "holders_unread") return floor !== null && (row.volume24h ?? 0) >= floor ? LIST_NOT_AVAILABLE : BASIS_LABEL.holders_unread;
  if (basis === "new_token" && row.ageDays !== null) return `New, ${formatCount(row.ageDays)} d`;
  if (basis === "one_holder" && row.holderShare !== null) return `One holder, ${shareText(row.holderShare)}`;
  return BASIS_LABEL[basis];
}

/** The supply basis of a row. With the cap column folded, a verified row carries its market cap here. */
export function basisValue(row: SpotTokensRow, floor: number | null, capColumn: boolean) {
  const words = basisWords(row, floor);
  if (words === null) return <NoData reason={NOT_BASE} />;
  if (row.marketCap === null) {
    return (
      <span title={capReasonText(row)} className={cn(WRAPS, "text-text-secondary")}>
        {words}
      </span>
    );
  }
  return (
    <span title="Market cap: circulating supply x price" className={WRAPS}>
      {words}
      {!capColumn && <span className="mono block text-text-primary [[data-capture-frame]_&]:ml-2 [[data-capture-frame]_&]:inline">{`${formatUsdFigure(row.marketCap)} cap`}</span>}
    </span>
  );
}

/** What a phone card writes under "Market cap": the figure, else the words of the basis. */
export function capOrBasis(row: SpotTokensRow, floor: number | null) {
  if (row.marketCap !== null) return <span className="mono">{formatUsdFigure(row.marketCap)}</span>;
  const words = basisWords(row, floor);
  return words === null ? <NoData reason={NOT_BASE} /> : <span className="text-text-secondary">{words}</span>;
}

const DEPLOYER_REASON = {
  details_unread: { short: "not read", long: "The details of this token are not read" },
  no_details: { short: "no details", long: "Hyperliquid gives no details for this token" },
  no_deployer: { short: "none named", long: "The details of this token name no deployer" },
} as const;

export function deployerValue(row: SpotTokensRow) {
  if (row.deployer !== null) return <AddressLink address={row.deployer} />;
  const reason = DEPLOYER_REASON[row.deployerReason ?? "details_unread"];
  return basisOf(row) === "details_unread" ? <NoData reason={reason.long} /> : <Missing word={reason.short} reason={reason.long} />;
}

export function deployedValue(row: SpotTokensRow) {
  if (row.deployedAt !== null) return dayText(row.deployedAt);
  // Without a deployer the cell beside has said why.
  if (row.deployer === null) return <NoData reason={DEPLOYER_REASON[row.deployerReason ?? "details_unread"].long} />;
  return <Missing word="no date" reason="The details of this token give no deploy time" />;
}
