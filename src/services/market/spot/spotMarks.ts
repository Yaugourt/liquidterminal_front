import { useDataFetching } from "@/hooks/useDataFetching";
import { postExternal } from "@/services/api/axios-config";
import { API_URLS } from "@/services/api/constants";
import type { HyperliquidBalance } from "@/services/market/tracker/types";
import type { SpotToken } from "./types";

/**
 * Mark price of every spot token in dollars, read from Hyperliquid by the
 * visitor's browser. An account's value on Hyperliquid is its balances at
 * these marks: our own token list stops at the most traded ones, and a wallet
 * holding anything else was worth less here than it is.
 */

export interface SpotMeta {
  universe: { name: string; tokens: [number, number]; index: number }[];
  tokens: { name: string; index: number }[];
}

export interface SpotMarks {
  meta: SpotMeta;
  /** Dollars per token, by token index. A token without a USDC pair has none. */
  byToken: ReadonlyMap<number, number>;
}

/** USDC, the unit every pair here is quoted in. */
const USDC_INDEX = 0;
const TTL_MS = 300_000;

export function readSpotMarks([meta, contexts]: [SpotMeta, { coin: string; markPx?: string | null }[]]): SpotMarks {
  const markOf = new Map(contexts.map((row) => [row.coin, Number(row.markPx)]));
  const byToken = new Map<number, number>([[USDC_INDEX, 1]]);
  for (const { name, tokens } of meta.universe) {
    const [base, quote] = tokens;
    const mark = markOf.get(name) ?? 0;
    if (quote === USDC_INDEX && mark > 0 && !byToken.has(base)) byToken.set(base, mark);
  }
  return { meta, byToken };
}

let cached: { at: number; value: Promise<SpotMarks> } | null = null;

/** Shared for 5 minutes by every reader of the page. A failed read is not kept. */
export function loadSpotMarks(): Promise<SpotMarks> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;
  const value = postExternal<[SpotMeta, { coin: string; markPx?: string | null }[]]>(
    `${API_URLS.HYPERLIQUID_API}/info`,
    { type: "spotMetaAndAssetCtxs" }
  ).then(readSpotMarks);
  cached = { at: Date.now(), value };
  value.catch(() => {
    if (cached?.value === value) cached = null;
  });
  return value;
}

export function useSpotMarks(): { marks: SpotMarks | null; isLoading: boolean } {
  const { data, isLoading } = useDataFetching<SpotMarks>({
    fetchFn: loadSpotMarks,
    refreshInterval: TTL_MS,
    maxRetries: 2,
  });
  return { marks: data ?? null, isLoading };
}

/**
 * Dollars per token of a balance: the token list's price when the token is in
 * it (seconds old), else Hyperliquid's mark (minutes old). Null when nobody
 * gave one: the balance is then left out of a total, and the page says so.
 */
export function spotBalancePrice(
  balance: Pick<HyperliquidBalance, "coin" | "token">,
  market: readonly SpotToken[],
  marks: SpotMarks | null
): number | null {
  if (balance.token === USDC_INDEX) return 1;
  const listed = findSpotToken(balance.coin, market)?.price ?? 0;
  return listed > 0 ? listed : marks?.byToken.get(balance.token) ?? null;
}

/** The token's row in the list, on its USDC pair: another pair is priced in its own quote token. */
export function findSpotToken(coin: string, market: readonly SpotToken[]): SpotToken | undefined {
  const name = coin.toLowerCase();
  return market.find((token) => token.name.toLowerCase() === name && (token.quote ?? "USDC") === "USDC");
}

/** The token lists carry USDT0 under the name of its pair. */
export const spotTokenLabel = (coin: string) => (coin === "USDT_USDC" ? "USDT0" : coin);
