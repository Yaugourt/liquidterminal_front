import type { HlpComposition, HlpPart } from "@/services/vaults";

/** Shown without the section's prefix where the account has its own column: "Strategy A". */
export const shortName = (name: string) => name.replace(/^HLP /, "");

/** Names an account of the book by its row in the composition; an account that is not there keeps its address. */
export function accountNames(parts: HlpComposition | null): (address: string) => string {
  const names = new Map((parts?.rows ?? []).map((row) => [row.address, row.kind === "own" ? "HLP, own account" : shortName(row.name)]));
  return (address) => names.get(address) ?? `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export type PartKind = "earn" | "inner" | "own";
/** What a part holds: USDC lent in Earn, a perp account, or the parent's own perp account. Null when Earn was not read. */
export const partKind = (row: HlpPart): PartKind | null => (row.kind === "own" ? "own" : row.earnUsd === null ? null : row.earnUsd > 0 ? "earn" : "inner");
export const HOLDS: Record<PartKind, string> = { earn: "Earn", inner: "Perp account", own: "Perp account" };
