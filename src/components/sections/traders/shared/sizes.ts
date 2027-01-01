import type { NeverTraded } from "@/services/traders/types";
import { countText, pctText } from "./labels";

/**
 * The listed accounts read twice: all of them, or the ones that have traded. Fifteen wallets that never traded held more
 * than half of the value listed when this was written, so a share of "the value" says little without the second reading.
 */
export type SizeBase = "listed" | "traded";
export const SIZE_BASES: ReadonlyArray<{ value: SizeBase; label: string }> = [
  { value: "listed", label: "All listed" },
  { value: "traded", label: "Have traded" },
];

interface SizedClass {
  accounts: number;
  value: number;
  neverTraded?: NeverTraded;
}

/** The accounts that never traded, over all the classes; null from an older back, which does not count them. */
export function neverTradedOf(classes: readonly SizedClass[]): NeverTraded | null {
  const own = classes.flatMap(({ neverTraded }) => (neverTraded ? [neverTraded] : []));
  if (own.length === 0 || own.length < classes.length) return null;
  return { accounts: own.reduce((sum, row) => sum + row.accounts, 0), value: own.reduce((sum, row) => sum + row.value, 0) };
}

/** A class with its share of the accounts and of the value of the base chosen. */
export type ClassShare<T> = T & { accountShare: number | null; valueShare: number | null };

/** The classes of a base: for the accounts that have traded, the others are taken out of each class and of both totals. */
export function classesOf<T extends SizedClass>(classes: readonly T[], base: SizeBase): { rows: ClassShare<T>[]; accounts: number; value: number } {
  const kept = classes.map((row) => (base === "traded" && row.neverTraded ? { ...row, accounts: row.accounts - row.neverTraded.accounts, value: Math.max(0, row.value - row.neverTraded.value) } : row));
  const accounts = kept.reduce((sum, row) => sum + row.accounts, 0);
  const value = kept.reduce((sum, row) => sum + row.value, 0);
  return { accounts, value, rows: kept.map((row) => ({ ...row, accountShare: accounts > 0 ? row.accounts / accounts : null, valueShare: value > 0 ? row.value / value : null })) };
}

/** "1,570 accounts that never traded hold 73.3% of the value": the sentence of both pages and of both Reports. */
export const neverTradedText = ({ accounts, value }: NeverTraded, listedValue: number) => `${countText(accounts)} accounts that never traded hold ${pctText(listedValue > 0 ? value / listedValue : null)} of the value`;
