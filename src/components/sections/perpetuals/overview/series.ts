import type { PerpsSeries } from "@/services/perps";

const NONE: readonly (number | null)[] = [];

/** The 7 day hourly price line of a market, or nothing: a row with no line shows an empty slot, never an invented one. */
export function priceLine(series: PerpsSeries | null, id: string): readonly (number | null)[] {
  return series?.price[id]?.c ?? NONE;
}

/** The 7 day hourly funding line of a market. */
export function fundingLine(series: PerpsSeries | null, id: string): readonly (number | null)[] {
  return series?.funding[id]?.f ?? NONE;
}
