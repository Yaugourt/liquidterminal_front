import type { ReadSet, VaultSizes } from "@/services/vaults";
import { countText, shareText, usdText } from "../shared/format";

export const SIZE_LABEL: Record<VaultSizes["classes"][number]["key"], string> = {
  "1m": "$1M or more",
  "100k": "$100K to $1M",
  "10k": "$10K to $100K",
  "1k": "$1K to $10K",
  under1k: "Under $1K",
  empty: "Empty",
};

/** "58 vaults read", or "31 of 58 vaults read" while the first round is running. */
export const setText = (set: ReadSet) => (set.read < set.expected ? `${countText(set.read)} of ${countText(set.expected)} vaults read` : `${countText(set.read)} vaults read`);
/** What the figures of the vaults read cover, for a legend and a note of the Report. */
export const setScope = (set: ReadSet) => `Vaults worth ${usdText(set.floorUsd)} or more${set.shareOfUserVaults === null ? "" : `, ${shareText(set.shareOfUserVaults)} of the value of open user vaults`}. The others are not read and nothing is extrapolated`;
