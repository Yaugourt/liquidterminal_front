import { loadAllPerpMetas, loadPerpDexs } from "@/services/market/perpDex/hooks/usePerpDexMarketData";
import { fetchAccountMode, fetchPerpState, fetchSpotState } from "./hyperliquid.service";
import type {
  HyperliquidAccountMode,
  HyperliquidBalance,
  HyperliquidPerpResponse,
  HyperliquidSpotState,
  WalletPerpAccount,
} from "./types";

/**
 * A wallet's whole HyperCore account: its tokens, and its perps on every DEX.
 *
 * Two rules of Hyperliquid decide what it is worth:
 * - each HIP-3 DEX has its own positions and margin, that a read of the main
 *   perps does not show;
 * - on a unified or portfolio margin account the money behind the perps is in
 *   the spot balances, so adding the perp account value counts it twice.
 * https://hyperliquid.gitbook.io/hyperliquid-docs/trading/account-abstraction-modes
 */
export interface WalletAccount {
  spotBalances: HyperliquidBalance[];
  perps: WalletPerpAccount;
}

/** Hyperliquid's own perps, in the `dex` field of a request. */
const MAIN = "";
const USDC_INDEX = 0;

/** The panels of a page ask at the same moment: one read serves them all. */
const SHARED_MS = 5_000;
/** An account changes mode by hand, rarely. */
const MODE_MS = 300_000;
/** A DEX where the wallet has nothing is asked again after this long. */
const IDLE_DEX_MS = 60_000;
/** Past this age, the last read of a DEX no longer stands in for a failed one. */
const FALLBACK_MS = 300_000;
const MAX_WALLETS = 50;

interface WalletMemo {
  shared: { at: number; value: Promise<WalletAccount> } | null;
  mode: { at: number; value: HyperliquidAccountMode } | null;
  dexs: Map<string, { at: number; state: HyperliquidPerpResponse }>;
}

const memos = new Map<string, WalletMemo>();

function memoOf(user: string): WalletMemo {
  const key = user.toLowerCase();
  let memo = memos.get(key);
  if (!memo) {
    memo = { shared: null, mode: null, dexs: new Map() };
    memos.set(key, memo);
    if (memos.size > MAX_WALLETS) memos.delete(memos.keys().next().value as string);
  }
  return memo;
}

export function readWalletAccount(user: string): Promise<WalletAccount> {
  const memo = memoOf(user);
  if (memo.shared && Date.now() - memo.shared.at < SHARED_MS) return memo.shared.value;
  const shared = { at: Date.now(), value: readAccount(user, memo) };
  memo.shared = shared;
  shared.value.catch(() => {
    if (memo.shared === shared) memo.shared = null;
  });
  return shared.value;
}

async function readAccount(user: string, memo: WalletMemo): Promise<WalletAccount> {
  const [spot, main, hip3, readMode] = await Promise.all([
    fetchSpotState(user),
    fetchPerpState(user),
    readHip3(user, memo),
    readAccountMode(user, memo),
  ]);
  // Only those accounts carry this field in their spot state.
  const mode = readMode ?? (spot.tokenToAvailableAfterMaintenance ? "unifiedAccount" : "default");
  const states = new Map([[MAIN, main], ...hip3.states]);
  return { spotBalances: spot.balances, perps: await perpAccount(mode, spot, states, !hip3.complete) };
}

async function readAccountMode(user: string, memo: WalletMemo): Promise<HyperliquidAccountMode | null> {
  if (memo.mode && Date.now() - memo.mode.at < MODE_MS) return memo.mode.value;
  try {
    const value = await fetchAccountMode(user);
    memo.mode = { at: Date.now(), value };
    return value;
  } catch {
    return memo.mode?.value ?? null;
  }
}

/** The wallet on every HIP-3 DEX. `complete` is false when one could not be read. */
async function readHip3(
  user: string,
  memo: WalletMemo
): Promise<{ states: [string, HyperliquidPerpResponse][]; complete: boolean }> {
  let names: string[];
  let complete = true;
  try {
    names = (await loadPerpDexs()).map((dex) => dex.name);
  } catch {
    names = [...memo.dexs.keys()];
    complete = false;
  }
  const states = await Promise.all(
    names.map(async (dex): Promise<[string, HyperliquidPerpResponse] | null> => {
      const last = memo.dexs.get(dex);
      if (last && isIdle(last.state) && Date.now() - last.at < IDLE_DEX_MS) return [dex, last.state];
      try {
        const state = await fetchPerpState(user, dex);
        memo.dexs.set(dex, { at: Date.now(), state });
        return [dex, state];
      } catch {
        if (last && Date.now() - last.at < FALLBACK_MS) return [dex, last.state];
        complete = false;
        return null;
      }
    })
  );
  return { states: states.filter((entry) => entry !== null), complete };
}

const num = (value: string | undefined) => Number(value) || 0;

const isIdle = (state: HyperliquidPerpResponse) =>
  state.assetPositions.length === 0 && num(state.marginSummary.accountValue) === 0;

const sumOf = (states: Iterable<HyperliquidPerpResponse>, pick: (state: HyperliquidPerpResponse) => string) =>
  [...states].reduce((sum, state) => sum + num(pick(state)), 0);

async function perpAccount(
  mode: HyperliquidAccountMode,
  spot: HyperliquidSpotState,
  states: ReadonlyMap<string, HyperliquidPerpResponse>,
  hip3Unread: boolean
): Promise<WalletPerpAccount> {
  const all = [...states.values()];
  const shared = {
    assetPositions: all.flatMap((state) => state.assetPositions),
    marginUsed: sumOf(all, (state) => state.marginSummary.totalMarginUsed),
    hip3Unread,
  };

  if (mode === "unifiedAccount" || mode === "portfolioMargin") {
    const margin =
      mode === "portfolioMargin"
        ? { equity: null, maintenanceRatio: spot.portfolioMarginRatio == null ? null : num(spot.portfolioMarginRatio) }
        : await unifiedMargin(spot.balances, states);
    // Hyperliquid: "individual perp dex user states are not meaningful" here.
    return { ...shared, ...margin, mode, collateralInSpot: true, accountValue: 0, withdrawable: null };
  }

  const accountValue = sumOf(all, (state) => state.marginSummary.accountValue);
  // Cross margin stops at each DEX: the closest to its limit is the one that counts.
  const ratios = all
    .map((state) => [num(state.crossMaintenanceMarginUsed), num(state.crossMarginSummary.accountValue)])
    .filter(([, equity]) => equity > 0)
    .map(([maintenance, equity]) => maintenance / equity);
  return {
    ...shared,
    mode,
    collateralInSpot: false,
    accountValue,
    equity: accountValue,
    maintenanceRatio: ratios.length > 0 ? Math.max(...ratios) : null,
    withdrawable: sumOf(all, (state) => state.withdrawable),
  };
}

/**
 * Hyperliquid's "unified account ratio": per collateral token, the maintenance
 * margin of the cross positions over the balance that isolated ones leave free.
 * The equity is what the wallet holds of those tokens, all dollar stablecoins.
 */
async function unifiedMargin(
  balances: readonly HyperliquidBalance[],
  states: ReadonlyMap<string, HyperliquidPerpResponse>
): Promise<Pick<WalletPerpAccount, "equity" | "maintenanceRatio">> {
  const open = [...states].filter(([, state]) => state.assetPositions.length > 0);
  let collateralOf: ReadonlyMap<string, number> = new Map();
  if (open.some(([dex]) => dex !== MAIN)) {
    try {
      collateralOf = (await loadAllPerpMetas()).dexCollateralIndex;
    } catch {
      return { equity: null, maintenanceRatio: null };
    }
  }

  const byToken = new Map<number, { cross: number; isolated: number }>();
  for (const [dex, state] of open) {
    const token = dex === MAIN ? USDC_INDEX : collateralOf.get(dex);
    if (token === undefined) return { equity: null, maintenanceRatio: null };
    const margin = byToken.get(token) ?? { cross: 0, isolated: 0 };
    margin.cross += num(state.crossMaintenanceMarginUsed);
    for (const { position } of state.assetPositions) {
      if (position.leverage.type === "isolated") margin.isolated += num(position.marginUsed);
    }
    byToken.set(token, margin);
  }

  let equity = 0;
  let ratio: number | null = null;
  for (const [token, { cross, isolated }] of byToken) {
    const held = num(balances.find((balance) => balance.token === token)?.total);
    equity += held;
    if (held > isolated) ratio = Math.max(ratio ?? 0, cross / (held - isolated));
  }
  return { equity, maintenanceRatio: ratio };
}
