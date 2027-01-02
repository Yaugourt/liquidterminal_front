/**
 * Static figures of the /socle panel demo. They stand for a reading of the
 * Perpetuals overview of 21 Nov (the values of the validated mockup) and are
 * labelled "Demo data" in every foot: nothing here is read from the API.
 */
import type { SourceId } from "../sources";

/** Fixed reading time of the demo panels, like the demo Report's. */
export const DEMO_READ_AT = Date.UTC(2026, 10, 21, 9, 43, 25);

export const DEMO_SOURCE: SourceId = "demo";

/** Two real ids, only to show how a foot with several sources reads. */
export const TWO_SOURCES: readonly SourceId[] = ["hyperliquid", "hypedexer"];

export interface DemoMarket {
  id: string;
  volume: number;
  openInterest: number;
  /** Share of the OI cap in use, a ratio. Native markets have no cap: null, an empty cell. */
  capUsed: number | null;
  price: number;
  change24h: number;
  /** Hourly funding rate, a ratio. */
  funding: number;
  /** Premium, a ratio. */
  premium: number;
  maxLeverage: number;
}

const perYear = (percentPerYear: number) => percentPerYear / 100 / (24 * 365);
const bp = (value: number) => value / 1e4;

export const DEMO_MARKETS: readonly DemoMarket[] = [
  { id: "BTC", volume: 7.43e9, openInterest: 2.13e9, capUsed: null, price: 58004, change24h: -0.0587, funding: perYear(-1.4), premium: bp(-11.6), maxLeverage: 40 },
  { id: "ETH", volume: 2.51e9, openInterest: 974e6, capUsed: null, price: 1641.4, change24h: -0.0596, funding: perYear(1.4), premium: bp(-10.9), maxLeverage: 25 },
  { id: "xyz:XYZ100", volume: 1.14e9, openInterest: 351.3e6, capUsed: 0.35, price: 25313, change24h: -0.0313, funding: perYear(5.5), premium: bp(13.6), maxLeverage: 30 },
  { id: "HYPE", volume: 904.1e6, openInterest: 1.08e9, capUsed: null, price: 58.561, change24h: -0.0955, funding: perYear(11), premium: bp(-4.2), maxLeverage: 10 },
  { id: "xyz:ANT", volume: 895.6e6, openInterest: 234.1e6, capUsed: 0.59, price: 86.877, change24h: -0.0496, funding: perYear(10.7), premium: bp(34.6), maxLeverage: 10 },
  { id: "xyz:NVDA", volume: 742.4e6, openInterest: 490.8e6, capUsed: 0.49, price: 128.54, change24h: -0.0974, funding: perYear(-13.2), premium: bp(22.9), maxLeverage: 10 },
  { id: "xyz:SP500", volume: 724.2e6, openInterest: 472.5e6, capUsed: 0.38, price: 6962.1, change24h: -0.024, funding: perYear(5.5), premium: bp(9), maxLeverage: 50 },
  { id: "ZEC", volume: 637.2e6, openInterest: 221.1e6, capUsed: null, price: 746.26, change24h: -0.1149, funding: perYear(11), premium: bp(-4.8), maxLeverage: 10 },
  { id: "xyz:SOXL", volume: 452.4e6, openInterest: 76e6, capUsed: 0.51, price: 31.749, change24h: -0.2143, funding: perYear(-390.1), premium: bp(16.1), maxLeverage: 10 },
  { id: "SOL", volume: 383.4e6, openInterest: 287.6e6, capUsed: null, price: 68.169, change24h: -0.0546, funding: perYear(-32.6), premium: bp(-14.9), maxLeverage: 20 },
  { id: "xyz:SKHX", volume: 292.5e6, openInterest: 250.7e6, capUsed: 0.25, price: 750.91, change24h: -0.0845, funding: perYear(4.6), premium: bp(24.4), maxLeverage: 10 },
  { id: "xyz:MU", volume: 197.9e6, openInterest: 144.2e6, capUsed: 0.29, price: 601.97, change24h: -0.09, funding: perYear(-5.7), premium: bp(31.6), maxLeverage: 10 },
  { id: "xyz:DRAM", volume: 112.5e6, openInterest: 67.1e6, capUsed: 0.27, price: 34.061, change24h: -0.0814, funding: perYear(-23.5), premium: bp(26.7), maxLeverage: 20 },
  { id: "xyz:GOOGL", volume: 111.2e6, openInterest: 124.7e6, capUsed: 0.25, price: 268.83, change24h: -0.0138, funding: perYear(-13.1), premium: bp(24), maxLeverage: 20 },
];

/**
 * A believable 7 day hourly series for a market: a seeded walk that ends near
 * its 24 h change, so the same market always draws the same line. `gap` makes a
 * stretch of missing hours, drawn as a break, never bridged.
 */
export function demoSeries(seed: number, drift: number, gap?: [number, number]): Array<number | null> {
  const points = 48;
  let state = seed * 9301 + 49297;
  const random = () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280 - 0.5;
  };
  let value = 100;
  const series: Array<number | null> = [];
  for (let i = 0; i < points; i++) {
    value += random() * 3 + drift / points * 100;
    series.push(gap && i >= gap[0] && i < gap[1] ? null : value);
  }
  return series;
}

/** Series of each market of the demo, keyed by id. HYPE has a gap on purpose. */
export const DEMO_SPARKS: Readonly<Record<string, Array<number | null>>> = Object.fromEntries(
  DEMO_MARKETS.map((market, index) => [market.id, demoSeries(index + 3, market.change24h, market.id === "HYPE" ? [20, 24] : undefined)])
);

export interface DemoMove {
  id: string;
  change24h: number;
  series: Array<number | null>;
}

export const DEMO_GAINS: readonly DemoMove[] = [
  { id: "VVV", change24h: 0.0591 },
  { id: "xyz:NATGAS", change24h: 0.0502 },
  { id: "BLUR", change24h: 0.0343 },
  { id: "xyz:CL", change24h: 0.0315 },
  { id: "xyz:TTWO", change24h: 0.0278 },
].map((m, i) => ({ ...m, series: demoSeries(40 + i, 0.05) }));

export const DEMO_DROPS: readonly DemoMove[] = [
  { id: "xyz:SOXL", change24h: -0.2143 },
  { id: "xyz:SNXX", change24h: -0.2136 },
  { id: "xyz:MUU", change24h: -0.212 },
  { id: "USELESS", change24h: -0.1767 },
  { id: "xyz:KORU", change24h: -0.1664 },
].map((m, i) => ({ ...m, series: demoSeries(60 + i, -0.1) }));

export const DEMO_CATEGORIES = [
  { name: "Crypto", volume: 12.54e9, share: 0.67, tone: "native" as const },
  { name: "Stocks", volume: 4.01e9, share: 0.21, tone: "hip3" as const },
  { name: "Indices", volume: 1.87e9, share: 0.1, tone: "hip3" as const },
  { name: "Commodities", volume: 359.2e6, share: 0.02, tone: "hip3" as const },
  { name: "Pre-IPO", volume: 57.5e6, share: 0.0031, tone: "hip3" as const },
  { name: "FX", volume: 6.5e6, share: 0.0003, tone: "hip3" as const },
];

export const DEMO_DEXES = [
  { name: "Native", full: "Hyperliquid", volume: 12.53e9, openInterest: 5.72e9, markets: 179 },
  { name: "xyz", full: "XYZ", volume: 6.17e9, openInterest: 4.17e9, markets: 123 },
  { name: "io", full: "EntropyIO", volume: 133.2e6, openInterest: 114.2e6, markets: 18 },
  { name: "para", full: "Paragon", volume: 9.99e6, openInterest: 12.6e6, markets: 33 },
  { name: "mkts", full: "Markets By Kinetiq", volume: 710e3, openInterest: 182e3, markets: 1 },
];

export const DEMO_ORDER_COST = [
  { id: "BTC", cost10k: 0.14, cost100k: 0.34, cost1m: 1.11 },
  { id: "ETH", cost10k: 0.45, cost100k: 0.68, cost1m: 1.98 },
  { id: "xyz:XYZ100", cost10k: 0.36, cost100k: 0.82, cost1m: 4.12 },
  { id: "HYPE", cost10k: 1.15, cost100k: 2.9, cost1m: 10.82 },
  { id: "xyz:ANT", cost10k: 1.7, cost100k: 4.68, cost1m: 27.58 },
  { id: "xyz:NVDA", cost10k: 0.85, cost100k: 2.94, cost1m: 15.33 },
];

export interface DemoFundingRow {
  id: string;
  /** Hourly funding rate, a ratio. */
  funding: number;
  series: Array<number | null>;
}

/** Hourly funding series that wander around their level and may cross zero. */
function fundingSeries(seed: number, level: number): Array<number | null> {
  let state = seed * 7919 + 104729;
  return Array.from({ length: 48 }, () => {
    state = (state * 9301 + 49297) % 233280;
    return level + (state / 233280 - 0.5) * Math.abs(level) * 1.6;
  });
}

export const DEMO_FUNDING_HIGH: readonly DemoFundingRow[] = [
  { id: "xyz:PURRDAT", year: 206.3 },
  { id: "RESOLV", year: 142.8 },
  { id: "xyz:TLT", year: 83.4 },
  { id: "SAGA", year: 75.1 },
  { id: "xyz:KSTR", year: 71.7 },
].map((m, i) => ({ id: m.id, funding: perYear(m.year), series: fundingSeries(80 + i, m.year) }));

export const DEMO_FUNDING_LOW: readonly DemoFundingRow[] = [
  { id: "xyz:SOXL", year: -390.1 },
  { id: "MET", year: -203.5 },
  { id: "xyz:JIO", year: -166.5 },
  { id: "xyz:SNXX", year: -147.3 },
  { id: "xyz:INTC", year: -109.1 },
].map((m, i) => ({ id: m.id, funding: perYear(m.year), series: fundingSeries(90 + i, m.year) }));
