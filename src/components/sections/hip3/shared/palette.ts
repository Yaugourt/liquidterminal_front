import type { Hip3Overview } from "@/services/hip3";

/** The colours of the HIP-3 DEXs: the four largest active ones each have one, every other DEX shares the grey. */
const SWATCH = ["bg-series-1", "bg-series-2", "bg-series-3", "bg-series-4"] as const;
const FILL = ["fill-series-1", "fill-series-2", "fill-series-3", "fill-series-4"] as const;
const REST_SWATCH = "bg-series-5";
const REST_FILL = "fill-series-5";

/** One colour of the page: the DEX it belongs to (or the group of the others), as the legend names it. */
export interface PaletteEntry {
  key: string;
  label: string;
  swatch: string;
  fill: string;
  /** True for the shared grey. */
  rest: boolean;
}

export interface DexPalette {
  /** The entries drawn from the bottom of a stack to its top: the DEXs with their own colour, then the grey. */
  entries: readonly PaletteEntry[];
  /** The entry of a DEX. */
  of: (dex: string) => PaletteEntry;
}

/**
 * The active DEXs of the answer, largest first: by the rank the back gives them, and without that block by their
 * volume over the window of the history. Every panel of the page takes its colour for a DEX from the same order, so a
 * DEX has one colour on the page, and the colour does not change with the window of the history.
 */
export function activeDexOrder(overview: Pick<Hip3Overview, "byDex" | "history">): string[] {
  const rows = overview.byDex.data?.rows.filter((row) => row.status === "active") ?? [];
  if (rows.length > 0) return [...rows].sort((a, b) => (a.volumeRank ?? Infinity) - (b.volumeRank ?? Infinity) || a.dex.localeCompare(b.dex)).map((row) => row.dex);
  const series = overview.history.data?.dexes.filter((dex) => dex.status === "active") ?? [];
  return [...series].sort((a, b) => (b.figures.volume.totalUsd ?? 0) - (a.figures.volume.totalUsd ?? 0) || a.dex.localeCompare(b.dex)).map((dex) => dex.dex);
}

/**
 * The palette of the page. `restLabel` names the grey in a legend: "Halted DEXs" when every DEX in it is halted,
 * "Other DEXs" otherwise.
 */
export function buildPalette(order: readonly string[], restLabel = "Other DEXs"): DexPalette {
  const own: PaletteEntry[] = order.slice(0, SWATCH.length).map((dex, index) => ({ key: dex, label: dex, swatch: SWATCH[index], fill: FILL[index], rest: false }));
  const rest: PaletteEntry = { key: "rest", label: restLabel, swatch: REST_SWATCH, fill: REST_FILL, rest: true };
  const byDex = new Map(own.map((entry) => [entry.key, entry]));
  return { entries: [...own, rest], of: (dex) => byDex.get(dex) ?? rest };
}
