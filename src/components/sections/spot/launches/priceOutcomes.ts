import type { SpotBand, SpotCurrency, SpotSale } from "@/services/spot";

/**
 * Does a token bought at a high price trade more: the sales of each price band by what became of their tokens at the
 * read. Pure, and only types are imported, so the contract script runs it as it is.
 */

export interface PriceClass {
  band: SpotBand;
  /** Every sale of the band. */
  sales: number;
  /** The sales a listed token is tied to: what a state is counted out of. The rest of `sales` is in no state. */
  tokens: number;
  trading: number;
  noTrade: number;
  noPair: number;
}

/**
 * The rule of the back's bands: the floor (or free) holds what is at or under it; the first range is above it, the
 * others hold their lower bound; none holds its upper one. So a sale is in one band and only one.
 */
export function inBand(paid: number, band: SpotBand, index: number): boolean {
  if (band.kind !== "range") return paid <= band.min;
  return (index === 1 ? paid > band.min : paid >= band.min) && (band.max === null || paid < band.max);
}

/** One row per band of an era, the lowest first. `bands` are those of `currency`; the two units are never mixed. */
export function priceClasses(bands: readonly SpotBand[], rows: readonly SpotSale[], currency: SpotCurrency): PriceClass[] {
  const era = rows.filter((row) => row.currency === currency);
  return bands.map((band, index) => {
    const inside = era.filter((row) => inBand(row.paid, band, index));
    const of = (outcome: SpotSale["outcome"]) => inside.filter((row) => row.outcome === outcome).length;
    const [trading, noTrade, noPair] = [of("trading"), of("no_trade"), of("no_pair")];
    return { band, sales: inside.length, tokens: trading + noTrade + noPair, trading, noTrade, noPair };
  });
}
