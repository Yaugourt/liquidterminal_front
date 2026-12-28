import type { SpotTokenRef } from "@/services/spot";
import { BridgeMark, Missing } from "../shared/cells";
import { moveClass, moveText, pairText, priceText, volumeText } from "../shared/labels";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { PAIR_CHANGE_REASON, PAIR_PRICE_REASON, PAIR_VOLUME_REASON } from "../shared/figure-reasons";
import type { SpotPairRow } from "@/services/spot";
import { PairLinks } from "../shared/TokenLink";

/** The cells of a pair, shared by the tables, the phone cards and the Report of the Markets tab. */

export function PairName({ pair, bridged }: { pair: { coin: string; base: SpotTokenRef; quote: SpotTokenRef }; bridged: boolean | null }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="truncate" title={`${pairText(pair)}, named ${pair.coin} by Hyperliquid`}>
        <PairLinks pair={pair} />
      </span>
      {bridged === true && <BridgeMark />}
    </span>
  );
}


/** A reason is written once per row: a pair of which nothing is known says it under its volume, the other cells are bare. */
const unknown = (row: SpotPairRow) => row.traded === null && row.volumeReason === "no_context";

export function volumeValue(row: SpotPairRow) {
  if (row.volume24h !== null) return volumeText(row.volume24h);
  const reason = PAIR_VOLUME_REASON[row.volumeReason ?? "no_context"];
  return <Missing word={reason.short} reason={reason.long} />;
}

/** The mid price, in the quote token. A pair with no trade shows it in grey. */
export function priceValue(row: SpotPairRow) {
  if (row.price === null) {
    const reason = PAIR_PRICE_REASON[row.priceReason ?? "no_context"];
    return unknown(row) ? <NoData reason={reason.long} /> : <Missing word={reason.short} reason={reason.long} />;
  }
  const where = `Mid price, in ${row.quote.name}`;
  return (
    <span title={row.traded === false ? `No trade in 24 hours. ${where}` : where} className={row.traded === false ? "text-text-tertiary" : undefined}>
      {priceText(row.price)}
    </span>
  );
}

export function changeValue(row: SpotPairRow) {
  if (row.change24h === null) {
    const reason = PAIR_CHANGE_REASON[row.changeReason ?? "no_context"];
    return unknown(row) ? <NoData reason={reason.long} /> : <Missing word={reason.short} reason={reason.long} />;
  }
  return <span className={moveClass(row.change24h)}>{moveText(row.change24h)}</span>;
}
