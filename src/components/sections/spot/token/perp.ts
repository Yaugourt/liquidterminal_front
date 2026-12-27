import { formatPct } from "@/lib/formatters/numberFormatting";
import type { SpotTokenPair, SpotTokenPerp } from "@/services/spot";
import { pairText } from "../shared/labels";

/** The words of the perpetual beside a token, on the screen and in the Report. */

type Perp = NonNullable<SpotTokenPerp["perp"]>;

export const gapText = (gap: number): string => formatPct(gap, { decimals: 2, signed: true });

/** The difference in a sentence: `0.08% under the HYPE perpetual`, and `level with` it when it rounds to nothing. */
export function gapPhrase(gap: number, coin: string): string {
  const size = formatPct(Math.abs(gap), { decimals: 2 });
  if (size === formatPct(0, { decimals: 2 })) return `level with the ${coin} perpetual`;
  return `${size} ${gap > 0 ? "over" : "under"} the ${coin} perpetual`;
}

/** Why no difference is given. Past the limit it never says the two are the same asset. */
export function gapReason(perp: Perp, maxGap: number): { short: string; long: string } {
  const limit = formatPct(maxGap, { decimals: 0 });
  switch (perp.gapReason) {
    case "above_limit":
      return { short: `over ${limit} apart`, long: `More than ${limit} apart: not compared, and may not be the same asset` };
    case "no_spot_price":
      return { short: "no spot price", long: "The spot pair has no mid price" };
    case "no_perp_price":
      return { short: "no perp price", long: "The perpetual has no mid price" };
    case "delisted":
      return { short: "delisted", long: "The perpetual is delisted" };
    default:
      return { short: "not given", long: "No difference is given" };
  }
}

export const perpStatus = (perp: Perp): string => (perp.delisted ? "Delisted" : perp.maxLeverage === null ? "Listed" : `Listed, up to ${perp.maxLeverage}x`);

export function spotPairName(coin: string | null, pairs: readonly SpotTokenPair[]): string | null {
  if (coin === null) return null;
  const pair = pairs.find((row) => row.coin === coin);
  return pair ? pairText(pair) : coin;
}
