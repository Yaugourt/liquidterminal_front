import { SPOT_SUPPLY_BASES, SPOT_TOKENS_BLOCK_SCHEMAS, type SpotSupplyBasis, type SpotTokensAnswer, type SpotTokensBasis, type SpotTokensRow } from "@/services/spot";
import { newestRead, oldestRead } from "../shared/read-times";
import type { SortChoice } from "../shared/sort";

/** The blocks of the answer, by name. */
const BLOCKS = Object.keys(SPOT_TOKENS_BLOCK_SCHEMAS) as Array<keyof typeof SPOT_TOKENS_BLOCK_SCHEMAS>;

/** The most recent read of the page: the top bar's "updated". Null when no block was read. */
export const newestReadAt = (data: SpotTokensAnswer): number | null => newestRead(data, BLOCKS);

/** The oldest read of the page: what the Report is dated by. Null when no block was read. */
export const oldestReadAt = (data: SpotTokensAnswer): number | null => oldestRead(data, BLOCKS);

/** What a token's market cap stands on; null for a token no pair has as its base: it has no supply basis. */
export const basisOf = (row: SpotTokensRow): SpotSupplyBasis | null => (row.basePairs === 0 ? null : (row.capReason ?? "verified"));

/** The bases at least one token stands on, in the order of the rule. */
export const basesHeld = (rows: readonly SpotTokensRow[]): SpotSupplyBasis[] => {
  const held = new Set(rows.map(basisOf));
  return SPOT_SUPPLY_BASES.filter((basis) => held.has(basis));
};

export interface TokenFilters {
  q: string;
  /** Null for every supply basis. */
  basis: SpotSupplyBasis | null;
  /** True to list only the tokens that are in a pair. */
  pair: boolean;
  traded: boolean;
  bridged: boolean;
}

export const NO_TOKEN_FILTERS: TokenFilters = { q: "", basis: null, pair: true, traded: false, bridged: false };

/**
 * Whether a token matches the search: its name, the full name Hyperliquid gives it, its number (`150` or `#150`) or its
 * token id. The number and the id are only looked at when the text is written like one: every id holds most short words.
 */
function matcher(q: string): (row: SpotTokensRow) => boolean {
  const needle = q.trim().toLowerCase();
  if (needle === "") return () => true;
  const number = /^#?(\d+)$/.exec(needle)?.[1];
  const byId = needle.startsWith("0x");
  return (row) =>
    row.name.toLowerCase().includes(needle) ||
    (row.fullName?.toLowerCase().includes(needle) ?? false) ||
    (number !== undefined && String(row.index).startsWith(number)) ||
    (byId && row.tokenId.toLowerCase().startsWith(needle));
}

export function filterTokens(rows: readonly SpotTokensRow[], { q, basis, pair, traded, bridged }: TokenFilters): SpotTokensRow[] {
  const matches = matcher(q);
  return rows.filter(
    (row) =>
      (!pair || row.pairs > 0) &&
      (!traded || (row.volume24h ?? 0) > 0) &&
      (!bridged || row.bridged === true) &&
      (basis === null || basisOf(row) === basis) &&
      matches(row)
  );
}

/** How many filters are set besides the search. */
export const filtersSet = ({ basis, pair, traded, bridged }: TokenFilters): number => Number(basis !== null) + Number(pair !== NO_TOKEN_FILTERS.pair) + Number(traded) + Number(bridged);

export type TokenSort = "volume" | "name" | "pairs" | "deployed";

export const TOKEN_SORTS: Readonly<Record<TokenSort, SortChoice<SpotTokensRow>>> = {
  volume: { label: "Volume", value: (row) => row.volume24h, dir: "desc", words: { desc: "Most first", asc: "Least first" } },
  name: { label: "Token", value: (row) => row.name, dir: "asc", words: { asc: "A to Z", desc: "Z to A" } },
  pairs: { label: "Pairs", value: (row) => row.pairs, dir: "desc", words: { desc: "Most first", asc: "Least first" } },
  deployed: { label: "Deployed", value: (row) => row.deployedAt, dir: "desc", words: { desc: "Newest first", asc: "Oldest first" } },
};

export const bridgedRows = (rows: readonly SpotTokensRow[]): SpotTokensRow[] => rows.filter((row) => row.bridged === true);

/** The share of the spot volume on tokens without a verified market cap; null when a share of it cannot be known. */
export function shareWithoutCap(basis: SpotTokensBasis): { share: number; volume: number } | null {
  const rows = basis.rows.filter((row) => row.basis !== "verified");
  if (rows.some((row) => row.share === null)) return null;
  return { share: rows.reduce((sum, row) => sum + (row.share ?? 0), 0), volume: rows.reduce((sum, row) => sum + row.volume24h, 0) };
}

/** The number of verified market caps: the `verified` row of the basis, 0 when it has none. */
export const verifiedCaps = (basis: SpotTokensBasis): number => basis.rows.find((row) => row.basis === "verified")?.tokens ?? 0;

/**
 * The volume a holder list is read from, to say on a row whether a list may be there. Null while no list is read at all
 * (switched off, or the rules are not read): no row then speaks of a list to come.
 */
export function listFloor(data: SpotTokensAnswer): number | null {
  if (data.glance.data && data.glance.data.holderLists === null) return null;
  return data.basis.data?.rules.holderListMinVolumeUsd ?? null;
}
