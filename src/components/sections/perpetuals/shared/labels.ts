import { HL_SECTIONS, menuHref } from "@/lib/sidebar-config";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { splitMarketId } from "@/components/socle/DexTag";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { currentHref } from "@/lib/moved-pages";

/** The names the backend's lower-case category keys are written with. */
const CATEGORY_LABELS: Record<string, string> = {
  crypto: "Crypto",
  stocks: "Stocks",
  indices: "Indices",
  commodities: "Commodities",
  fx: "FX",
  preipo: "Pre-IPO",
  rates: "Rates",
  other: "Other",
};

/** What "Other" holds, said wherever the category appears: HIP-3 markets Hyperliquid's category list has no entry for. */
export const OTHER_CATEGORY_NOTE = "Other: HIP-3 markets Hyperliquid lists in no category";

/** Whether a list of categories has the "Other" bucket, so its note is said only when it is there. */
export const hasOtherCategory = (rows: readonly { key: string }[]): boolean => rows.some((row) => row.key === "other");

/** A category key as the screen writes it: `stocks` is "Stocks"; a key we have no name for is capitalised. */
export function categoryLabel(key: string): string {
  return CATEGORY_LABELS[key] ?? (key ? key[0].toUpperCase() + key.slice(1) : "Other");
}

/** A market in a sentence or a tip: `SOXL xyz` (name, then its DEX), never `xyz:SOXL`. */
export function marketText(id: string): string {
  const { name, dex } = splitMarketId(id);
  return dex ? `${name} ${dex}` : name;
}

/**
 * Where a row of this section leads: today's page of the market, native and HIP-3 each on theirs. It has the live chart,
 * order book and trade tape, which `/perpetuals/[coin]` does not, so no row of `moved-pages.json` replaces it.
 */
export function marketHref(id: string): string {
  const { name, dex } = splitMarketId(id);
  return dex ? `/market/perpdex/${encodeURIComponent(dex)}/${encodeURIComponent(name)}` : `/market/perp/${encodeURIComponent(name)}`;
}

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");
const HIP3 = HL_SECTIONS.find((section) => section.id === "hip3");

/**
 * The door to a tab of this section, by its exact name: an unbuilt tab gives a disabled door, so
 * the page never links to a 404. Reads the registry, so a tab that gets built lights its doors.
 */
export function doorToTab(label: string): DoorTarget {
  const tab = PERPETUALS?.v2Tabs?.find((candidate) => candidate.label === label);
  if (!tab) throw new Error(`The Perpetuals section has no tab named ${label}`);
  return { label, href: tab.href, off: tab.off };
}

/** The door to the HIP-3 section: its pages of today until the section is public. */
export function doorToHip3(): DoorTarget {
  return { label: "HIP-3", href: HIP3 ? menuHref(HIP3) : currentHref("/market/perpdex") };
}

/** An hour of a history as a tip writes it: `7 Dec, 09:00 UTC`. */
export const hourText = (time: number) => `${formatUtcDay(time)}, ${formatUtcClock(time)} UTC`;
