import type { Hip3DexRow, Hip3DexsAddresses, Hip3DexsGrowth, Hip3DexsStake, Hip3Role, Hip3Stake } from "@/services/hip3";
import { permissionText } from "./labels";

/**
 * The pure model of the HIP-3 DEXs tab: what the panels and the Report take from the answer, with no React in it. An
 * unknown figure is `null`, never 0; a real 0 (a halted DEX has no volume) is a fact and stays 0.
 */

export type DexStatus = "active" | "halted";

/* ------------------------------------------------------------------ */
/* The registry                                                        */
/* ------------------------------------------------------------------ */

/** The DEXs that trade (the back lists them first, by volume). */
export const activeDexes = (rows: readonly Hip3DexRow[]): Hip3DexRow[] => rows.filter((row) => row.status === "active");

/** The active DEXs, largest first: the order the page takes its colours from, the same as the Overview's. */
export const colourOrder = (rows: readonly Hip3DexRow[]): string[] =>
  [...activeDexes(rows)].sort((a, b) => (a.volumeRank ?? Infinity) - (b.volumeRank ?? Infinity) || a.dex.localeCompare(b.dex)).map((row) => row.dex);

/** The DEX's full name as a title, or its code. */
export const dexTitle = (row: { dex: string; fullName: string | null }) => (row.fullName !== null && row.fullName !== row.dex ? `${row.dex}, ${row.fullName}` : row.dex);

/** True when no row has a value for a column: the column is folded away instead of drawing a dash on every row. */
export const columnEmpty = (rows: readonly Hip3DexRow[], value: (row: Hip3DexRow) => unknown): boolean => rows.length > 0 && rows.every((row) => value(row) == null);

/** The date the tab calls "Since": the first market registered on the DEX. */
export const sinceOf = (row: Hip3DexRow): number | null => row.firstRegisteredAt;

/** Whether each DEX trades, by code. */
export const statusByDex = (rows: readonly Hip3DexRow[]): Map<string, DexStatus> => new Map(rows.map((row) => [row.dex, row.status]));

/** The DEX that has used most of its cap, over those that have one. */
export function fullestCap(rows: readonly Hip3DexRow[]): { dex: string; usedPct: number } | null {
  let best: { dex: string; usedPct: number } | null = null;
  for (const row of rows) {
    const used = row.cap?.usedPct;
    if (used != null && (best === null || used > best.usedPct)) best = { dex: row.dex, usedPct: used };
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Growth mode                                                         */
/* ------------------------------------------------------------------ */

/** One active DEX in the growth table. `null` where the metas copy gave nothing. */
export interface GrowthLine {
  dex: string;
  growth: number | null;
  standard: number | null;
  /** The growth part of the DEX's 24 hour volume. */
  volumeShare: number | null;
  feeScale: Hip3DexsGrowth["rows"][number]["feeScale"];
}

/** The active DEXs of the growth block, in the order the back gives them (largest first). */
export function growthLines(growth: Hip3DexsGrowth): GrowthLine[] {
  return growth.rows
    .filter((row) => row.status === "active")
    .map((row) => ({ dex: row.dex, growth: row.growth?.growth ?? null, standard: row.growth?.standard ?? null, volumeShare: row.flow?.volumeShare ?? null, feeScale: row.feeScale }));
}

/** A line of the growth table: a DEX, or the whole of the active DEXs (`total`). */
export type GrowthTableLine = GrowthLine & { total?: true };

/**
 * The lines of the growth table: each active DEX, then the whole of them. The scale of the whole is the range over the
 * active DEXs, and is unknown as soon as one DEX's scale is.
 */
export function growthTable(growth: Hip3DexsGrowth): GrowthTableLine[] {
  const lines = growthLines(growth);
  const figures = growthFigures(growth);
  const scales = lines.map((row) => row.feeScale);
  const known = scales.length > 0 && scales.every((scale) => scale !== null && scale.min !== null && scale.max !== null);
  const feeScale = known ? { min: Math.min(...scales.map((scale) => scale?.min ?? Infinity)), max: Math.max(...scales.map((scale) => scale?.max ?? -Infinity)), atOne: figures.atOne ?? 0 } : null;
  return [...lines, { dex: "All active", growth: figures.growthMarkets, standard: figures.standardMarkets, volumeShare: figures.volumeShare, feeScale, total: true }];
}

/** The figures over the live markets of the active DEXs. */
export interface GrowthFigures {
  growthMarkets: number;
  standardMarkets: number;
  liveMarkets: number;
  volumeShare: number | null;
  oiShare: number | null;
  growthVolumeUsd: number;
  volumeUsd: number;
  growthOiUsd: number;
  oiUsd: number;
  /** Live markets whose fee scale is 1.0; null when a DEX's scale is not known. */
  atOne: number | null;
}

export function growthFigures(growth: Hip3DexsGrowth): GrowthFigures {
  const { total } = growth;
  const active = growth.rows.filter((row) => row.status === "active");
  return {
    growthMarkets: total.growth.markets,
    standardMarkets: total.standard.markets,
    liveMarkets: total.growth.markets + total.standard.markets + total.unlisted,
    volumeShare: total.volumeShare,
    oiShare: total.oiShare,
    growthVolumeUsd: total.growth.volumeUsd,
    volumeUsd: total.growth.volumeUsd + total.standard.volumeUsd,
    growthOiUsd: total.growth.oiUsd,
    oiUsd: total.growth.oiUsd + total.standard.oiUsd,
    atOne: active.every((row) => row.feeScale !== null) ? active.reduce((sum, row) => sum + (row.feeScale?.atOne ?? 0), 0) : null,
  };
}

/* ------------------------------------------------------------------ */
/* Stake                                                               */
/* ------------------------------------------------------------------ */

/** One deployer address with the DEXs it deploys. */
export interface DeployerRow {
  address: string;
  dexes: string[];
  stake: Hip3Stake | null;
  /** True when one of its DEXs trades; null when the registry is not read, so the status is not known. */
  active: boolean | null;
}

/** The deployers, the largest stake first, the ones whose stake was not read last. */
export function deployerRows(stake: Hip3DexsStake, status: ReadonlyMap<string, DexStatus>): DeployerRow[] {
  return stake.rows
    .map((row) => ({ address: row.address, dexes: row.dexes, stake: row.stake, active: row.dexes.every((dex) => !status.has(dex)) ? null : row.dexes.some((dex) => status.get(dex) === "active") }))
    .sort((a, b) => (b.stake?.delegatedHype ?? -1) - (a.stake?.delegatedHype ?? -1));
}

export interface StakeFigures {
  required: number;
  deployers: number;
  /** Deployers whose stake was read. */
  read: number;
  /** Deployers at or above the requirement, and the DEXs they stand behind. */
  met: number;
  metDexes: string[];
  /** Delegated HYPE over the deployers read. */
  totalHype: number | null;
  /** The part of it under a DEX that trades, and the part under halted DEXs only: null unless every stake is read and every status known. */
  activeHype: number | null;
  haltedHype: number | null;
  pendingHype: number;
  pendingCount: number;
}

export function stakeFigures(stake: Hip3DexsStake, deployers: readonly DeployerRow[]): StakeFigures {
  const read = deployers.filter((row) => row.stake !== null);
  const sum = (rows: readonly DeployerRow[]) => rows.reduce((total, row) => total + (row.stake?.delegatedHype ?? 0), 0);
  const split = read.length === deployers.length && deployers.every((row) => row.active !== null);
  const met = read.filter((row) => (row.stake?.delegatedHype ?? 0) >= stake.requiredHype);
  return {
    required: stake.requiredHype,
    deployers: deployers.length,
    read: read.length,
    met: met.length,
    metDexes: met.flatMap((row) => row.dexes),
    totalHype: read.length === 0 ? null : sum(read),
    activeHype: split ? sum(deployers.filter((row) => row.active)) : null,
    haltedHype: split ? sum(deployers.filter((row) => !row.active)) : null,
    pendingHype: read.reduce((total, row) => total + (row.stake?.pendingWithdrawalHype ?? 0), 0),
    pendingCount: read.reduce((total, row) => total + (row.stake?.nPendingWithdrawals ?? 0), 0),
  };
}

/** The deployers that serve one DEX and those that serve several (km and mkts share one). */
export function deployerSplit(deployers: readonly DeployerRow[]): { one: number; several: number; severalDexes: string[] | null } {
  const several = deployers.filter((row) => row.dexes.length > 1);
  return { one: deployers.length - several.length, several: several.length, severalDexes: several[0]?.dexes ?? null };
}

/** The scale of the stake bars: a round figure above the largest stake, with room for the line of the requirement. */
export function stakeScale(rows: readonly DeployerRow[], required: number): number {
  const largest = Math.max(required, ...rows.map((row) => row.stake?.delegatedHype ?? 0));
  return Math.ceil(largest / 1e5) * 1e5 + 1e5;
}

/* ------------------------------------------------------------------ */
/* Shared addresses                                                    */
/* ------------------------------------------------------------------ */

/** One address that serves several DEXs. */
export interface SharedRow {
  address: string;
  dexes: string[];
  roles: Hip3Role[];
  /** What the address may do as a sub-deployer, in words; `null` when it is not a sub-deployer of any of them. */
  permissions: string | null;
}

/**
 * What an address may do as a sub-deployer: `Set oracle` when every DEX gives it that single permission, else how many
 * it holds (`7 and 9 permissions`). Null when it holds none.
 */
function permissionsWords(row: Hip3DexsAddresses["rows"][number]): string | null {
  const perDex = row.dexes
    .map((dex) => ({ dex, list: row.roles.filter((role) => role.dex === dex && role.role === "subDeployer").flatMap((role) => role.permissions) }))
    .filter(({ list }) => list.length > 0);
  if (perDex.length === 0) return null;
  const first = perDex[0].list;
  if (perDex.every(({ list }) => list.length === 1 && list[0] === first[0])) return permissionText(first[0]);
  // Each count says which DEX it belongs to ("7 on km, 9 on mkts"): a bare "7 and 9 permissions" reads as one list.
  if (perDex.length === 1) return `${first.length} permission${first.length === 1 ? "" : "s"}`;
  return perDex.map(({ dex, list }) => `${list.length} on ${dex}`).join(", ");
}

/** The shared addresses: the ones that serve the most DEXs first, then the ones with the weightiest role, then by address. */
export function sharedRows(addresses: Hip3DexsAddresses): SharedRow[] {
  const order: Hip3Role[] = ["deployer", "feeRecipient", "oracleUpdater", "subDeployer"];
  const rank = (row: SharedRow) => Math.min(...row.roles.map((role) => order.indexOf(role)));
  return addresses.rows
    .map((row) => ({ address: row.address, dexes: row.dexes, roles: [...new Set(row.roles.map((role) => role.role))], permissions: permissionsWords(row) }))
    .sort((a, b) => b.dexes.length - a.dexes.length || rank(a) - rank(b) || a.address.localeCompare(b.address));
}

/** How many shared addresses each group of DEXs has in common (`km and mkts`: 5), the largest group first. */
export function sharedGroups(rows: readonly SharedRow[]): Array<{ dexes: string[]; count: number }> {
  const groups = new Map<string, { dexes: string[]; count: number }>();
  for (const row of rows) {
    const key = row.dexes.join(",");
    const group = groups.get(key) ?? { dexes: row.dexes, count: 0 };
    group.count += 1;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.dexes.join().localeCompare(b.dexes.join()));
}
