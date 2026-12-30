/**
 * What HIP-4 lists against what is traded, group by group (categories, deployers): each group's part of the open markets
 * and its part of the contracts traded in 24 hours. Pure, no HTTP layer: `scripts/charts/hip4-*.check.mjs` reads it. The
 * two parts are of different things (markets, contracts), and contracts are not dollars.
 */

export interface ListedGroup {
  id: string;
  /** Its open markets. */
  markets: number;
  /** Its contracts in 24 h; null when not read. */
  contracts: number | null;
  /** Its part of all contracts in 24 h, as the back computed it; null when not read. */
  contractsShare: number | null;
}

export interface ListedRow extends ListedGroup {
  /** Its part of all open markets. A group with no open market is a true 0. */
  marketsShare: number;
}

/**
 * Whether the two sides can be compared: `no-market` (nothing is open), `one-group` (a single group has everything),
 * `no-contracts` (the 24 hour volumes are not read), `nothing-traded` (they are read and all are 0).
 */
export type ListedVerdict = "ok" | "no-market" | "one-group" | "no-contracts" | "nothing-traded";

export interface ListedTraded {
  /** The group with the most contracts first, then the most markets. */
  rows: ListedRow[];
  markets: number;
  /** All contracts in 24 h; null when a group's are not read (a partial sum is not the total). */
  contracts: number | null;
  verdict: ListedVerdict;
}

function verdictOf(groups: readonly ListedGroup[], markets: number): ListedVerdict {
  if (markets === 0) return "no-market";
  if (groups.every((group) => group.contracts === 0)) return "nothing-traded";
  if (groups.every((group) => group.contractsShare === null)) return "no-contracts";
  if (groups.filter((group) => group.markets > 0 || (group.contracts ?? 0) > 0).length < 2) return "one-group";
  return "ok";
}

export function listedTraded(groups: readonly ListedGroup[]): ListedTraded {
  const markets = groups.reduce((sum, group) => sum + group.markets, 0);
  const contracts = groups.length > 0 && groups.every((group) => group.contracts !== null) ? groups.reduce((sum, group) => sum + (group.contracts as number), 0) : null;
  const rank = (share: number | null) => share ?? -1;
  const rows = groups
    .map((group) => ({ ...group, marketsShare: markets > 0 ? group.markets / markets : 0 }))
    .sort((a, b) => rank(b.contractsShare) - rank(a.contractsShare) || b.markets - a.markets || a.id.localeCompare(b.id));
  return { rows, markets, contracts, verdict: verdictOf(groups, markets) };
}
