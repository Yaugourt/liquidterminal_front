import type { Hip4Ladder, Hip4OddsPoint } from "@/services/hip4";

/** The pure model of the odds by strike: no React, a figure the strikes do not give is null. */

export const ladderId = (ladder: Hip4Ladder): string => `${ladder.asset}|${ladder.closesAt}|${ladder.deployer}`;

/** `CL (xyz)` for `xyz:CL`, `BTC` for `BTC`. */
export function assetText(asset: string): string {
  const [dex, name] = asset.split(":");
  return name ? `${name} (${dex})` : asset;
}

/** The assets with a ladder: BTC and HYPE first, then the other native markets, then the HIP-3 ones. */
export function ladderAssets(ladders: readonly Hip4Ladder[]): string[] {
  const rank = (asset: string) => (asset === "BTC" ? 0 : asset === "HYPE" ? 1 : asset.includes(":") ? 3 : 2);
  return [...new Set(ladders.map((ladder) => ladder.asset))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/** The ladder to draw: the one chosen, else the next to close of the chosen asset, else of the first asset. */
export function pickLadder(ladders: readonly Hip4Ladder[], asset: string | null, id: string | null): Hip4Ladder | null {
  const wanted = asset !== null && ladders.some((ladder) => ladder.asset === asset) ? asset : ladderAssets(ladders)[0];
  const own = ladders.filter((ladder) => ladder.asset === wanted);
  return own.find((ladder) => ladderId(ladder) === id) ?? own[0] ?? null;
}

export const agreeing = (points: readonly Hip4OddsPoint[]): Hip4OddsPoint[] => points.filter((point) => point.inOrder);

/** The price the quotes give this probability of ending above, on the straight line between two strikes; null when the strikes do not reach it. */
export function priceAtOdds(points: readonly Hip4OddsPoint[], odds: number): number | null {
  const line = agreeing(points);
  for (let i = 1; i < line.length; i += 1) {
    const [low, high] = [line[i - 1], line[i]];
    if (low.mid >= odds && high.mid <= odds) return low.mid === high.mid ? low.strike : low.strike + ((low.mid - odds) / (low.mid - high.mid)) * (high.strike - low.strike);
  }
  return null;
}

/** A price read between two strikes is not known to the cent: four figures say what it is worth. */
export function betweenText(price: number): string {
  const power = Math.floor(Math.log10(price)) - 3;
  const step = 10 ** power;
  const digits = Math.max(0, -power);
  return (Math.round(price / step) * step).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** A strike as it was listed: 47,500 or 80.115. */
export const strikeText = (strike: number): string => strike.toLocaleString("en-US", { maximumFractionDigits: 6 });

/** `56%`, `<1%`, `>99%`: a probability is never rounded to a certainty. */
export function oddsText(mid: number): string {
  if (mid < 0.01) return "<1%";
  if (mid > 0.99) return ">99%";
  return `${Math.round(mid * 100)}%`;
}

export interface OddsFacts {
  even: number | null;
  /** Where the odds of ending above are 90% and 10%: four chances in five are between. Null when the strikes do not reach both. */
  range: { low: number; high: number } | null;
  apart: number;
  contracts24h: number;
}

export function oddsFacts(ladder: Hip4Ladder): OddsFacts {
  const low = priceAtOdds(ladder.points, 0.9);
  const high = priceAtOdds(ladder.points, 0.1);
  return {
    even: priceAtOdds(ladder.points, 0.5),
    range: low !== null && high !== null ? { low, high } : null,
    apart: ladder.points.filter((point) => !point.inOrder).length,
    contracts24h: ladder.points.reduce((sum, point) => sum + (point.contracts24h ?? 0), 0),
  };
}
