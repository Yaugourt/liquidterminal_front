import type { Hip4DeployersShares, Hip4DeployerTableRow, Hip4WhereDeployerRow } from "@/services/hip4";
import { listedTraded, type ListedTraded } from "../shared/listed-traded";

/** The open markets against the contracts traded, by deployer (the protocol is one of the groups): the `shares` block as the back cut it. */
export function listedByDeployer(shares: Hip4DeployersShares): ListedTraded {
  const contracts = new Map(shares.contracts24h.parts.map((part) => [part.deployer, part]));
  return listedTraded(
    shares.markets.parts.map((part) => ({ id: part.deployer, markets: part.value ?? 0, contracts: contracts.get(part.deployer)?.value ?? null, contractsShare: contracts.get(part.deployer)?.share ?? null }))
  );
}

export interface LockedRow {
  deployer: string;
  inRegistry: boolean;
  contracts: number;
  collateral: number;
  /** Contracts traded in 24 h for each USDC locked. */
  ratio: number;
}

export interface PerLocked {
  /** The highest ratio first. */
  rows: LockedRow[];
  /** Left out: no USDC locked (nothing to divide by), and a figure not read. */
  empty: string[];
  unread: string[];
  /** Over the rows drawn: all their contracts over all their USDC; null without a row. */
  overall: number | null;
}

/** The contracts of 24 hours for each USDC locked, deployer by deployer (the protocol is one of them): the `table` block. */
export function perLocked(table: readonly Hip4DeployerTableRow[]): PerLocked {
  const rows: LockedRow[] = [];
  const empty: string[] = [];
  const unread: string[] = [];
  for (const { deployer, inRegistry, contracts24h, collateralUsdc } of table) {
    if (contracts24h === null || collateralUsdc === null) unread.push(deployer);
    else if (collateralUsdc <= 0) empty.push(deployer);
    else rows.push({ deployer, inRegistry, contracts: contracts24h, collateral: collateralUsdc, ratio: contracts24h / collateralUsdc });
  }
  rows.sort((a, b) => b.ratio - a.ratio || a.deployer.localeCompare(b.deployer));
  const locked = rows.reduce((sum, row) => sum + row.collateral, 0);
  return { rows, empty, unread, overall: locked > 0 ? rows.reduce((sum, row) => sum + row.contracts, 0) / locked : null };
}

export interface TradedRow {
  deployer: string;
  inRegistry: boolean;
  open: number;
  traded: number;
  idle: number;
}

export interface TradedOfOpen {
  /** The most open markets first. */
  rows: TradedRow[];
  /** No open market: nothing to say of them. */
  none: string[];
  /** Over the rows drawn. */
  open: number;
  traded: number;
}

/**
 * How many of each deployer's open markets traded a contract in 24 hours: the `where` block of the Activity tab. Null when
 * a deployer with open markets has no count (the volumes are not read): a part would pass for the whole.
 */
export function tradedOfOpen(where: readonly Hip4WhereDeployerRow[]): TradedOfOpen | null {
  const listed = where.filter((row) => row.marketsOpen > 0);
  if (listed.some((row) => row.marketsTraded === null)) return null;
  const rows = listed
    .map(({ deployer, inRegistry, marketsOpen, marketsTraded }) => ({ deployer, inRegistry, open: marketsOpen, traded: marketsTraded as number, idle: marketsOpen - (marketsTraded as number) }))
    .sort((a, b) => b.open - a.open || a.deployer.localeCompare(b.deployer));
  return {
    rows,
    none: where.filter((row) => row.marketsOpen === 0).map((row) => row.deployer),
    open: rows.reduce((sum, row) => sum + row.open, 0),
    traded: rows.reduce((sum, row) => sum + row.traded, 0),
  };
}
