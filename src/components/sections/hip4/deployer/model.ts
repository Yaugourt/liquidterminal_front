import { HIP4_REASON, type Hip4DeployerDelegations, type Hip4DeployerFees, type Hip4DeployerMarket, type Hip4DeployerPage, type Hip4MarketPrice } from "@/services/hip4";

/**
 * The pure model of the page of one HIP-4 deployer: what its panels and its Report take from the answer, with no React in
 * it. A figure that was not read is `null`, never 0; a true 0 stays 0. No clock but the answer's own read times.
 */

/** The deployer's name the address says, decoded (Next hands over the segment as the browser wrote it). */
export function nameFromSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** The shape of a registry name, as the back accepts it: what may be written back in a title or a sentence of the address. */
export const isDeployerName = (name: string): boolean => /^[A-Za-z0-9_-]{1,32}$/.test(name);

const readTimes = (page: Hip4DeployerPage): number[] =>
  [page.head, page.markets, page.delegations, page.fees].flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));

/** The newest read time among the blocks that have figures: what the top bar shows. */
export function newestReadAt(page: Hip4DeployerPage): number | null {
  const times = readTimes(page);
  return times.length === 0 ? null : Math.max(...times);
}

/** The oldest read time among the blocks that have figures: a sheet is as old as its oldest figure. */
export function oldestReadAt(page: Hip4DeployerPage): number | null {
  const times = readTimes(page);
  return times.length === 0 ? null : Math.min(...times);
}

/* ------------------------------------------------------------------ */
/* Markets                                                             */
/* ------------------------------------------------------------------ */

export const marketId = (row: Hip4DeployerMarket): string => `${row.kind}-${row.id}`;

/** The price of a row when it can be shown: a last trade. Any other kind is left out rather than shown under this name. */
export const lastPrice = (price: Hip4MarketPrice): number | null => (price.kind === "last" ? price.value : null);

export type MarketSort = "contracts" | "collateral" | "closes";

export const MARKET_SORTS: ReadonlyArray<{ value: MarketSort; label: string }> = [
  { value: "contracts", label: "Contracts" },
  { value: "collateral", label: "Collateral" },
  { value: "closes", label: "Closing first" },
];

const sortValue = (row: Hip4DeployerMarket, sort: MarketSort): number | null => (sort === "contracts" ? row.contracts24h : sort === "collateral" ? row.collateralUsdc : row.closesAt);

/** The sorts that have a value on at least one row. */
export const availableSorts = (rows: readonly Hip4DeployerMarket[]) => MARKET_SORTS.filter(({ value }) => rows.some((row) => sortValue(row, value) !== null));

/** The largest first, or the soonest to close; a row without the value goes last. The answer's order breaks the ties. */
export function sortMarkets(rows: readonly Hip4DeployerMarket[], sort: MarketSort): Hip4DeployerMarket[] {
  return [...rows].sort((a, b) => {
    const left = sortValue(a, sort);
    const right = sortValue(b, sort);
    if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1;
    return sort === "closes" ? left - right : right - left;
  });
}

/** The next closing among the markets the back still calls live; those awaiting settlement are past theirs. */
export function nextToClose(rows: readonly Hip4DeployerMarket[]): number | null {
  const times = rows.flatMap((row) => (row.status === "live" && row.closesAt !== null ? [row.closesAt] : []));
  return times.length === 0 ? null : Math.min(...times);
}

export const pricedCount = (rows: readonly Hip4DeployerMarket[]): number => rows.filter((row) => lastPrice(row.price) !== null).length;

/** Why no row has a price, when they all say the same thing. */
export function noPriceReason(rows: readonly Hip4DeployerMarket[]): "noTrade" | "feedOff" | "mixed" {
  if (rows.every((row) => row.price.reason === HIP4_REASON.noTradeSeen)) return "noTrade";
  if (rows.every((row) => row.price.reason === HIP4_REASON.fillsFeedOff)) return "feedOff";
  return "mixed";
}

/**
 * How many of the deployer's markets traded in the window, out of all of them; null when the answer does not hold every
 * market or the volume of one of them, so a count is never short.
 */
export function tradedMarkets(rows: readonly Hip4DeployerMarket[], total: number): { traded: number; total: number } | null {
  if (total === 0 || rows.length !== total || rows.some((row) => row.contracts24h === null)) return null;
  return { traded: rows.filter((row) => (row.contracts24h ?? 0) > 0).length, total };
}

/* ------------------------------------------------------------------ */
/* Delegations                                                         */
/* ------------------------------------------------------------------ */

export interface AddressLine {
  address: string;
  /** The permissions it holds and those it does not, in the order of the columns. */
  held: string[];
  notHeld: string[];
}

export function addressLines(delegations: Hip4DeployerDelegations): AddressLine[] {
  return delegations.addresses.map(({ address, permissions }) => ({
    address,
    held: delegations.permissions.filter((permission) => permissions[permission] === true),
    notHeld: delegations.permissions.filter((permission) => permissions[permission] !== true),
  }));
}

/* ------------------------------------------------------------------ */
/* Fee scales                                                          */
/* ------------------------------------------------------------------ */

export interface DeployerScaleLine {
  /** Null for the outcomes and markets that write none. */
  scale: number | null;
  markets: number;
  outcomes: number;
  /** Of the deployer's open markets. */
  share: number | null;
}

/** One line per scale written on the deployer's open markets, the lowest first, then those that write none. */
export function feeLines(fees: Hip4DeployerFees): DeployerScaleLine[] {
  const total = fees.ladder.reduce((sum, rung) => sum + rung.markets, fees.notWritten.markets);
  const share = (markets: number) => (total > 0 ? markets / total : null);
  const lines: DeployerScaleLine[] = fees.ladder.map((rung) => ({ scale: rung.scale, markets: rung.markets, outcomes: rung.outcomes, share: share(rung.markets) }));
  if (fees.notWritten.markets > 0 || fees.notWritten.outcomes > 0) {
    lines.push({ scale: null, markets: fees.notWritten.markets, outcomes: fees.notWritten.outcomes, share: share(fees.notWritten.markets) });
  }
  return lines;
}
