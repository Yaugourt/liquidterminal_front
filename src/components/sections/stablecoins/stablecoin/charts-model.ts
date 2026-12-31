import type { StablecoinRole } from "@/services/stable";

/**
 * The HIP-3 DEXs that hold open interest, the largest first, and their sum. Null under two of them: there is nothing to
 * set side by side.
 */
export function openInterestSplit(role: StablecoinRole | null | undefined) {
  const rows = (role?.dexs ?? []).filter((row) => row.openInterestUsd > 0).sort((a, b) => b.openInterestUsd - a.openInterestUsd);
  return rows.length < 2 ? null : { rows, totalUsd: rows.reduce((sum, row) => sum + row.openInterestUsd, 0) };
}
