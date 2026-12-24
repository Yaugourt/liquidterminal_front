import type { DistributionSpreadClass, FileWindow } from "@/services/traders";
import { WINDOW_TEXT } from "../shared/labels";

/** The four windows of the ranking file, as a panel's choice. */
export const WINDOW_OPTIONS: ReadonlyArray<{ value: FileWindow; label: string }> = (["day", "week", "month", "allTime"] as const).map((value) => ({ value, label: WINDOW_TEXT[value] }));

/** The edges of the result classes in words (USD): the same steps the API cuts at. */
const EDGE_TEXT: Record<number, string> = { 0: "$0", 10: "$10", 100: "$100", 1_000: "$1K", 10_000: "$10K", 100_000: "$100K", 1_000_000: "$1M" };
const edge = (value: number) => (value < 0 ? `-${EDGE_TEXT[-value] ?? ""}` : (EDGE_TEXT[value] ?? ""));

/** A result class named by its bounds: "-$1K to -$100", "Exactly $0", "$1M or more". */
export function resultClassText(c: DistributionSpreadClass): string {
  if (c.kind === "zero") return "Exactly $0";
  if (c.min === null && c.max !== null) return `${edge(c.max)} or less`;
  if (c.max === null && c.min !== null) return `${edge(c.min)} or more`;
  return `${edge(c.min ?? 0)} to ${edge(c.max ?? 0)}`;
}

/** The ranks of the concentration table in words ("Top 10" on a phone, under a "Largest" head). */
export const topText = (top: number, short = false) => `${short ? "Top" : "Largest"} ${top.toLocaleString("en-US")}`;

/** The precaution of the size classes, written where a reader could take them for a cause. */
export const VALUE_NOW_NOTE = "Accounts are placed by their value now, so a small account may have lost its funds. Not a measure of who loses more.";
