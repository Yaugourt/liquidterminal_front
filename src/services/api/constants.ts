import { env } from "@/lib/env";

/**
 * Polling intervals for `useDataFetching` and its derivatives.
 * Calibrated against backend cache TTLs and the global rate limiter (20 req/s burst).
 * Prefer these to magic numbers so cadence stays consistent across the app.
 *
 *   REALTIME — 5s   : ultra-fresh data (EVM blocks). Use sparingly.
 *   FAST     — 10s  : real-time market widgets where 10s lag is acceptable.
 *   DEFAULT  — 30s  : safe default; matches most backend Redis TTLs.
 *   STATIC   — 60s  : slow-moving data (overview snapshots, leaderboards).
 *   DAILY    — 5min : daily aggregates.
 *   HOURLY   — 1h   : long-window stats.
 *   DISABLED — 0    : explicit no-poll (one-shot fetch). Keep as 0 so the hook short-circuits.
 */
export const REFRESH_INTERVALS = {
  REALTIME: 5_000,
  FAST: 10_000,
  DEFAULT: 30_000,
  STATIC: 60_000,
  DAILY: 300_000,
  HOURLY: 3_600_000,
  DISABLED: 0,
} as const;

// API Base URLs
export const API_URLS = {
  // Notre backend
  LOCAL_BACKEND: env.NEXT_PUBLIC_API,
  
  // APIs externes Hyperliquid
  HYPERLIQUID_RPC: 'https://rpc.hyperliquid.xyz',
  /** HyperEVM JSON-RPC (chain 999) — keyless reads such as .hl/.hype name resolution. */
  HYPEREVM_RPC: 'https://rpc.hyperliquid.xyz/evm',
  HYPERLIQUID_API: 'https://api.hyperliquid.xyz',
  HYPERLIQUID_UI_API: 'https://api-ui.hyperliquid.xyz',
  
  // APIs tierces (Hypurrscan is read through the backend only)
  LLAMA_FI_API: 'https://api.llama.fi',
  /** Public host serving Hyperfolio's relative protocol logos (`/hyperlend.jpg`). */
  HYPERFOLIO_ASSETS: 'https://hyperfolio.xyz',
  /** HyperEVM block explorer (the in-app explorer only resolves HyperCore hashes). */
  HYPEREVMSCAN: 'https://hyperevmscan.io',
} as const;

// Endpoints spécifiques
export const ENDPOINTS = {
  // Explorer endpoints (Hyperliquid RPC)
  EXPLORER_BLOCK_DETAILS: '/explorer',
  EXPLORER_TX_DETAILS: '/explorer',
  EXPLORER_USER_DETAILS: '/explorer',
  
  // Hyperliquid API endpoints
  HYPERLIQUID_INFO: '/info',
  
  // Hyperliquid UI API endpoints
  HYPERLIQUID_UI_INFO: '/info',
  
  // LlamaFi endpoints
  LLAMA_FI_HYPERLIQUID_BRIDGE: '/protocol/hyperliquid-bridge',
  
  // Notre backend endpoints
  STAKING_VALIDATIONS: '/staking/validations',
  STAKING_UNSTAKING_QUEUE: '/staking/unstaking-queue',
  STAKING_VALIDATORS: '/staking/validators',
  STAKING_VALIDATORS_TRENDING: '/staking/validators/trending',
  STAKING_VALIDATOR_VOTES: '/staking/validators/votes',
  STAKING_HOLDERS_TOP: '/staking/holders/top',
  STAKING_HOLDERS_STATS: '/staking/holders/stats',
  MARKET_VAULTS: '/market/vaults',
  LIQUIDATIONS: '/liquidations',
  LIQUIDATIONS_RECENT: '/liquidations/recent',
  LIQUIDATIONS_STATS_ALL: '/liquidations/stats/all',
  LIQUIDATIONS_CHART_DATA: '/liquidations/chart-data',
  LIQUIDATIONS_DATA: '/liquidations/data',
  LIQUIDATIONS_HISTORICAL_CHART: '/liquidations/historical/chart',
  LIQUIDATIONS_HISTORICAL_TOP: '/liquidations/historical/top',
  LIQUIDATIONS_ANALYTICS_STATS: '/liquidations/analytics/stats',

  // Indexer vault endpoints (HypeDexer proxy)
  INDEXER_VAULT_SUMMARIES: '/indexer/vaults/vaultSummaries',
  INDEXER_VAULT_DETAILS: '/indexer/vaults/vaultDetails',
  INDEXER_VAULT_DAILY_SNAPSHOTS: '/indexer/vaults/dailySnapshots',
  INDEXER_VAULT_EQUITY_SNAPSHOTS: '/indexer/vaults/equitySnapshots',
  INDEXER_USER_VAULT_EQUITIES: '/indexer/vaults/userVaultEquities',
  INDEXER_VAULT_LEDGER: '/indexer/vaults/vaultLedger',
  INDEXER_VAULT_LEADERBOARD_FOLLOWERS: '/indexer/vaults/leaderboards/followers-gained',
  INDEXER_VAULT_LEADERBOARD_OUTFLOWS: '/indexer/vaults/leaderboards/outflows',

  /** Analytics — priority gas stats (window + optional coin) */
  INDEXER_ANALYTICS_PRIORITY_FEES_STATS: '/indexer/analytics/priority-fees/stats',
  /** Users leaderboard (use query `by=priority_fees`) */
  INDEXER_USERS_LEADERBOARD: '/indexer/users/leaderboard',
  /** HIP-3 gossip priority-fee auction history */
  INDEXER_HIP3_PRIORITY_FEES_GOSSIP_HISTORY: '/indexer/hip3/priority-fees/gossip/history',
  /** Recent fills (supports `has_priority_gas`) */
  INDEXER_FILLS_RECENT: '/indexer/fills/recent',
  /** Priority gas burned per bucket, rebuilt by our backend (`window=24h|7d`) */
  PRIORITY_FEES_SERIES: '/market/priority-fees/series',

  // Perpetuals Overview (docs/DATA_BUDGET.md FR-149, FR-150)
  PERPS_OVERVIEW: '/perps/overview',
  PERPS_MARKETS: '/perps/markets',
  PERPS_SERIES: '/perps/series',
  PERPS_LIQUIDATIONS: '/perps/liquidations',
  PERPS_FUNDING: '/perps/funding',
  PERPS_FUNDING_HEAT: '/perps/funding/heat',
  PERPS_FUNDING_HISTORY: '/perps/funding/history',
  PERPS_OI: '/perps/oi',
  PERPS_OI_HISTORY: '/perps/oi/history',
  PERPS_POSITIONING: '/perps/positioning',
  PERPS_POSITIONING_COIN: '/perps/positioning/coin',
  PERPS_POSITIONING_LEADERBOARD: '/perps/positioning/leaderboard',
  PERPS_POSITIONING_HIP3_LEADERBOARD: '/perps/positioning/hip3-leaderboard',
  PERPS_ORDER_FLOW: '/perps/order-flow',
  PERPS_LIQUIDITY: '/perps/liquidity',
  PERPS_LIQUIDITY_HISTORY: '/perps/liquidity/history',
  PERPS_LIQUIDITY_MARKET: '/perps/liquidity/market',
  PERPS_LIQUIDATIONS_MARKET: '/perps/liquidations/market',
  PERPS_POSITIONING_MARKET: '/perps/positioning/market',
  PERPS_PRICE_HISTORY: '/perps/price/history',
  /** One market's live figures: the route takes the market id as its last path segment (`/perps/market/BTC`) */
  PERPS_MARKET: '/perps/market',

  // HIP-3 Overview (docs/DATA_BUDGET.md FR-171, FR-172)
  HIP3_OVERVIEW: '/hip3/overview',
  HIP3_HISTORY: '/hip3/history',
  // HIP-3 DEXs tab (docs/DATA_BUDGET.md FR-173)
  HIP3_DEXS: '/hip3/dexs',
  // HIP-3 DEX page: `/hip3/dexs/<dex>` (+ `/history`, `/traders`), the journal and the registrations feed (docs/DATA_BUDGET.md FR-174 to FR-178)
  HIP3_EVENTS: '/hip3/events',
  HIP3_REGISTRATIONS: '/hip3/registrations',
  // HIP-3 Auctions tab (docs/DATA_BUDGET.md FR-179, FR-180)
  HIP3_AUCTIONS: '/hip3/auctions',

  // HIP-4 Overview tab (docs/DATA_BUDGET.md FR-181)
  HIP4_OVERVIEW: '/hip4/overview',
  // HIP-4 Deployers tab (docs/DATA_BUDGET.md FR-222) and the page of one deployer, `/hip4/deployers/<name>` (FR-223)
  HIP4_DEPLOYERS: '/hip4/deployers',
  // HIP-4 Activity tab: the minute figures (docs/DATA_BUDGET.md FR-224), the days and hours (FR-225), the latest fills (FR-226)
  HIP4_ACTIVITY: '/hip4/activity',
  HIP4_ACTIVITY_HISTORY: '/hip4/activity/history',
  HIP4_FILLS: '/hip4/fills',
  /** The results of the settled outcomes, their counts and the markets awaiting theirs. */
  HIP4_SETTLED: '/hip4/settled',
  // Spot Overview tab (docs/DATA_BUDGET.md FR-228)
  SPOT_OVERVIEW: '/spot/overview',
  // Spot Markets tab (docs/DATA_BUDGET.md FR-232)
  SPOT_MARKETS: '/spot/markets',
  // Spot Tokens tab (docs/DATA_BUDGET.md FR-233)
  SPOT_TOKENS: '/spot/tokens',
  // The page of one Spot token: `/spot/token/<index>` (docs/DATA_BUDGET.md FR-234), its candles under `/candles` (FR-235)
  SPOT_TOKEN: '/spot/token',
  /** Spot Launches tab: the deploy auction, its past sales and what became of the tokens. */
  SPOT_LAUNCHES: '/spot/launches',
  // Spot Order flow tab (docs/DATA_BUDGET.md FR-237)
  SPOT_ORDER_FLOW: '/spot/order-flow',
} as const;

// Helper functions pour construire les URLs complètes
const buildUrl = (baseUrl: keyof typeof API_URLS, endpoint: string): string => {
  return `${API_URLS[baseUrl]}${endpoint}`;
};

export const buildHyperliquidUrl = (endpoint: keyof typeof ENDPOINTS): string => {
  return buildUrl('HYPERLIQUID_API', ENDPOINTS[endpoint]);
};
