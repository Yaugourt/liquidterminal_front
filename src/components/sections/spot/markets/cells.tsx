import type { SpotTokenRef } from "@/services/spot";
import { BridgeMark, Missing } from "../shared/cells";
import { moveClass, moveText, pairText, priceText, volumeText } from "../shared/labels";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import type { SpotPairRow } from "@/services/spot";

/** The cells of a pair, shared by the tables, the phone cards and the Report of the Markets tab. */

export function PairName({ pair, bridged }: { pair: { coin: string; base: SpotTokenRef; quote: SpotTokenRef }; bridged: boolean | null }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="truncate" title={`${pairText(pair)}, named ${pair.coin} by Hyperliquid`}>
        {pairText(pair)}
      </span>
      {bridged === true && <BridgeMark />}
    </span>
  );
}

const NO_CONTEXT = "Hyperliquid's reading says nothing of this pair";
const NO_TRADE = "No trade in 24 hours";

const VOLUME_REASON = { no_context: { short: "not read", long: NO_CONTEXT }, unpriced_quote: { short: "quote not priced", long: "The quote token has no price against USDC" } } as const;
const PRICE_REASON = { no_context: { short: "not read", long: NO_CONTEXT }, no_mid: { short: "no price", long: "No price: the book has no best bid and ask" } } as const;
const CHANGE_REASON = {
  no_context: { short: "not read", long: NO_CONTEXT },
  no_trade: { short: "no trade", long: `${NO_TRADE}: no change` },
  no_previous_price: { short: "no earlier price", long: "One of the two prices 24 hours apart is missing" },
} as const;

/** A reason is written once per row: a pair of which nothing is known says it under its volume, the other cells are bare. */
const unknown = (row: SpotPairRow) => row.traded === null && row.volumeReason === "no_context";

export function volumeValue(row: SpotPairRow) {
  if (row.volume24h !== null) return volumeText(row.volume24h);
  const reason = VOLUME_REASON[row.volumeReason ?? "no_context"];
  return <Missing word={reason.short} reason={reason.long} />;
}

/** The mid price, in the quote token. A pair with no trade shows it in grey. */
export function priceValue(row: SpotPairRow) {
  if (row.price === null) {
    const reason = PRICE_REASON[row.priceReason ?? "no_context"];
    return unknown(row) ? <NoData reason={reason.long} /> : <Missing word={reason.short} reason={reason.long} />;
  }
  const where = `Mid price, in ${row.quote.name}`;
  return (
    <span title={row.traded === false ? `${NO_TRADE}. ${where}` : where} className={row.traded === false ? "text-text-tertiary" : undefined}>
      {priceText(row.price)}
    </span>
  );
}

export function changeValue(row: SpotPairRow) {
  if (row.change24h === null) {
    const reason = CHANGE_REASON[row.changeReason ?? "no_context"];
    return unknown(row) ? <NoData reason={reason.long} /> : <Missing word={reason.short} reason={reason.long} />;
  }
  return <span className={moveClass(row.change24h)}>{moveText(row.change24h)}</span>;
}
