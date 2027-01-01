import { compactCount, compactHype, compactUsd, formatPct } from "@/lib/formatters/numberFormatting";
import type { Block, PfCostKnown, PfDay, PfFill, PfGossipCosts, PfPayer, PriorityFeesOverview } from "@/services/priority-fees";
import { PAYERS_OFF_REASON } from "@/services/priority-fees/types";

/*
 * Pure helpers of the Priority fees Overview: the texts of HYPE, dollar and rate figures, the shares of the payers, the
 * classes of the rate histogram and the rank correlation of the Report. No clock, no I/O.
 */

/** HYPE with the precision its size needs: four decimals under 1, two under 100, compact above. Never a dash. */
export function hypeText(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "";
  const abs = Math.abs(n);
  if (abs > 0 && abs < 0.0001) return "< 0.0001";
  return compactHype(n, { decimals: abs < 1 ? 4 : 2, fallback: "" });
}

/** Dollars, estimated from HYPE at a price: always written with "est." by the caller's label. */
export function usdText(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "";
  if (n > 0 && n < 0.01) return "< $0.01";
  return compactUsd(n, { decimals: n < 100 ? 2 : undefined, fallback: "" });
}

export const countText = (n: number | null | undefined) => compactCount(n, { fallback: "" });
export const shareText = (fraction: number | null | undefined) => formatPct(fraction, { decimals: 1, fallback: "" });

/** The rate a fill paid, in basis points of its value: HYPE x HYPE price / value x 10,000. Null without a price or a value. */
export function rateBp(fill: PfFill, hypeUsd: number | null): number | null {
  if (hypeUsd === null || fill.notional <= 0) return null;
  return ((fill.hype * hypeUsd) / fill.notional) * 1e4;
}

export const bpText = (bp: number | null) => (bp === null ? "" : bp < 0.01 ? "< 0.01" : bp.toFixed(bp < 10 ? 2 : 1));

/**
 * The classes of the rate histogram, in basis points: the bounds are those of the axis. 8 bp is not a cap: for an IOC order a
 * higher rate, up to 100%, is no faster and only breaks ties between orders received at a similar time; for an ALO order the
 * rate sets the place in the queue (Hyperliquid docs, priority fees).
 */
export const RATE_BOUNDS = [0, 0.1, 0.5, 1, 2, 4, 8] as const;

/** Fills per class: the last class holds 8 bp and anything above. */
export function rateClasses(rates: readonly number[]): number[] {
  const counts = new Array<number>(RATE_BOUNDS.length).fill(0);
  for (const rate of rates) {
    let index = RATE_BOUNDS.length - 1;
    for (let i = 1; i < RATE_BOUNDS.length; i++) {
      if (rate < RATE_BOUNDS[i]) {
        index = i - 1;
        break;
      }
    }
    counts[index]++;
  }
  return counts;
}

/** The middle value; between the two middle ones when their number is even. Null when there is none. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return (sorted[Math.ceil(half) - 1] + sorted[Math.floor(half)]) / 2;
}

/** The value at a fraction of the sorted values (nearest rank), for a share of them such as 9 in 10: a median is `median`. Null when there is none. */
export function quantile(values: readonly number[], q: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))];
}

/** The ranking of payers is switched off on the service: nothing failed, and asking again would not bring it. */
export const payersOff = (data: PriorityFeesOverview | null): boolean => data !== null && [data.payers24h, data.payers7d].every((block) => block.data === null && block.reasons.includes(PAYERS_OFF_REASON));
/** What the page and the Report say in place of the ranking while it is switched off. */
export const PAYERS_OFF_LINE = { title: "The ranking of payers is switched off", text: "The service does not read which addresses paid most, so their table and their chart are not shown." };

/** How the HYPE of the payers read splits by rank: 1, 2 to 10, 11 to 100. Shares of the window's total. */
export function payerSplit(rows: readonly PfPayer[], total: number) {
  const sum = (from: number, to: number) => rows.slice(from, to).reduce((s, r) => s + r.hype, 0);
  const first = sum(0, 1);
  const next = sum(1, 10);
  const rest = sum(10, 100);
  const listed = first + next + rest;
  const share = (v: number) => (total > 0 ? v / total : null);
  return {
    first,
    next,
    rest,
    others: Math.max(0, total - listed),
    firstShare: share(first),
    top10Share: share(first + next),
    restShare: share(rest),
    othersShare: share(Math.max(0, total - listed)),
    hundredth: rows.length >= 100 ? rows[99].hype : null,
  };
}

/** Median of the full days (the running one left out). */
export function dailyMedian(days: readonly PfDay[]): number | null {
  const full = days.filter((d) => !d.partial).map((d) => d.hype);
  return median(full);
}

/** Spearman rank correlation of two series of the same length (ties get their mean rank). Null under 10 pairs. */
export function spearman(a: readonly number[], b: readonly number[]): number | null {
  const n = Math.min(a.length, b.length);
  if (n < 10) return null;
  const ranks = (values: readonly number[]) => {
    const order = values.map((v, i) => ({ v, i })).sort((x, y) => x.v - y.v);
    const out = new Array<number>(values.length);
    for (let i = 0; i < order.length; ) {
      let j = i;
      while (j + 1 < order.length && order[j + 1].v === order[i].v) j++;
      for (let k = i; k <= j; k++) out[order[k].i] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return out;
  };
  const ra = ranks(a.slice(0, n));
  const rb = ranks(b.slice(0, n));
  const mean = (n + 1) / 2;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    num += (ra[i] - mean) * (rb[i] - mean);
    da += (ra[i] - mean) ** 2;
    db += (rb[i] - mean) ** 2;
  }
  return da > 0 && db > 0 ? num / Math.sqrt(da * db) : null;
}

const blocksOf = (data: PriorityFeesOverview): Block<unknown>[] => Object.values(data) as Block<unknown>[];

/** The newest read time of the answer: what the header says the page was read at. */
export function newestReadAt(data: PriorityFeesOverview): number | null {
  const times = blocksOf(data).map((b) => b.readAt).filter((t): t is number => t !== null);
  return times.length ? Math.max(...times) : null;
}

/** Full days compared with the moves of BTC: enough for thirds of 30, short enough that the growth of the mechanism does not lead. */
export const MOVE_DAYS = 90;
/** The latest of them, drawn apart: were the busy days only the recent ones? */
export const MOVE_RECENT = 30;
export type MoveDay = PfDay & { btcRange: number };

export interface BurnAndMoves {
  /** Oldest first. */
  days: MoveDay[];
  /** Median burn of the third of the days where BTC moved least, and most, with the range that bounds each. */
  calm: { hype: number; upTo: number };
  wild: { hype: number; from: number };
  rho: number | null;
}

/** The burn of each full day against the range of BTC that day. Null under 15 days: a third would be a handful. */
export function burnAndMoves(all: readonly PfDay[]): BurnAndMoves | null {
  const days = all.filter((day): day is MoveDay => !day.partial && day.hype > 0 && day.btcRange !== null && day.btcRange > 0).slice(-MOVE_DAYS);
  if (days.length < 15) return null;
  const byMove = [...days].sort((a, b) => a.btcRange - b.btcRange);
  const third = Math.floor(days.length / 3);
  const calm = byMove.slice(0, third);
  const wild = byMove.slice(-third);
  const middle = (list: readonly MoveDay[]) => median(list.map((day) => day.hype)) ?? 0;
  return {
    days,
    calm: { hype: middle(calm), upTo: calm[third - 1].btcRange },
    wild: { hype: middle(wild), from: wild[0].btcRange },
    rho: spearman(days.map((day) => day.hype), days.map((day) => day.btcRange)),
  };
}

/* ---- how much of the trading pays ---- */

/** A full UTC day: null when the day, or its counts, were not served. */
export interface UseDay {
  day: string;
  fills: number | null;
  allFills: number | null;
  /** Fills that paid over every fill of the venue. */
  share: number | null;
  payers: number | null;
}
interface UseMedian {
  days: number;
  share: number;
  payers: number;
}
export interface PriorityUse {
  /** Every day from the first one counted to the last full one, on an even axis. */
  days: UseDay[];
  /** Days of that span without their counts. */
  notCounted: number;
  last: UseDay & { share: number; payers: number };
  highest: UseDay & { share: number };
  /** Median day of the latest counted days, and of the first ones when the two do not overlap. */
  latest: UseMedian;
  first: UseMedian | null;
}
/** Counted days in each median: about four weeks, since weekends pay less. */
export const USE_DAYS = 28;
/** Under this many counted days there is no line to read. */
const USE_NEEDS = 5;
const DAY_MS = 86_400_000;

/** The share of the fills that paid priority and the addresses that paid, by full day. Null when too few days are counted. */
export function priorityUse(all: readonly PfDay[]): PriorityUse | null {
  const rows = all
    .filter((day) => !day.partial)
    .map(({ day, fills = null, allFills = null, payers = null }): UseDay => ({ day, fills, allFills, payers, share: fills !== null && allFills !== null && allFills > 0 ? fills / allFills : null }));
  const counted = rows.filter((day): day is PriorityUse["last"] => day.share !== null && day.payers !== null);
  if (counted.length < USE_NEEDS) return null;
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const days: UseDay[] = [];
  for (let ms = Date.parse(counted[0].day); ms <= Date.parse(rows[rows.length - 1].day); ms += DAY_MS) {
    const day = new Date(ms).toISOString().slice(0, 10);
    days.push(byDay.get(day) ?? { day, fills: null, allFills: null, share: null, payers: null });
  }
  const middle = (list: readonly PriorityUse["last"][]): UseMedian => ({ days: list.length, share: median(list.map((day) => day.share)) ?? 0, payers: median(list.map((day) => day.payers)) ?? 0 });
  return {
    days,
    notCounted: days.filter((day) => day.share === null || day.payers === null).length,
    last: counted[counted.length - 1],
    highest: counted.reduce((best, day) => (day.share > best.share ? day : best)),
    latest: middle(counted.slice(-USE_DAYS)),
    first: counted.length >= 2 * USE_DAYS ? middle(counted.slice(0, USE_DAYS)) : null,
  };
}

/* ---- what each gossip auction costs ---- */

export interface GossipPrice {
  slot: number;
  start: number;
  price: number;
  /** Stored by the source; otherwise a tenth of the start of the next auction. */
  stored: boolean;
}
export interface GossipPrices {
  floor: number;
  rows: GossipPrice[];
  /** Start of the first and of the last auction over, with a price or not. */
  from: number;
  to: number;
  auctions: number;
  /** The figures of the slots with a price. */
  slots: { slot: number; median: number; lowest: number; highest: number }[];
  stored: number;
  recovered: number;
  /** Auctions with no price, by reason. */
  unsold: number;
  waiting: number;
  unread: number;
}

/** The auctions over with a known price. Null when none has one, or when the answer is older than the field. */
export function gossipPrices(costs: PfGossipCosts | undefined): GossipPrices | null {
  if (!costs) return null;
  const all = costs.slots.flatMap(({ slot, starts, prices, known }) => starts.map((start, i) => ({ slot, start, price: prices[i] ?? null, known: known[i] })));
  const rows = all.flatMap(({ slot, start, price, known }): GossipPrice[] => (price === null ? [] : [{ slot, start, price, stored: known === "stored" }]));
  if (rows.length === 0) return null;
  const starts = all.map((row) => row.start);
  const without = (reason: PfCostKnown) => all.filter((row) => row.price === null && row.known === reason).length;
  const stored = rows.filter((row) => row.stored).length;
  return {
    floor: costs.floor,
    rows,
    from: Math.min(...starts),
    to: Math.max(...starts),
    auctions: all.length,
    slots: costs.slots.flatMap(({ slot }) => {
      const prices = rows.filter((row) => row.slot === slot).map((row) => row.price);
      return prices.length === 0 ? [] : [{ slot, median: median(prices) ?? 0, lowest: Math.min(...prices), highest: Math.max(...prices) }];
    }),
    stored,
    recovered: rows.length - stored,
    unsold: without("unsold"),
    waiting: without("waiting"),
    unread: without("unread"),
  };
}

/**
 * The slots with an auction running that the stored readings do not hold: a sum over the readings leaves them out. Hyperliquid
 * runs three, the readings of the source had two when this was written. None when either block was not read.
 */
export function absentSlots({ gossipLive, gossipCycles }: Pick<PriorityFeesOverview, "gossipLive" | "gossipCycles">): number[] {
  const held = gossipCycles.data?.bySlot.map((row) => row.slot);
  return held && gossipLive.data ? gossipLive.data.slots.map((row) => row.slot).filter((slot) => !held.includes(slot)) : [];
}

/** "Slot 2: not in the stored readings", or nothing. */
export const absentWords = (slots: readonly number[]): string[] => (slots.length === 0 ? [] : [`${slots.length === 1 ? "Slot" : "Slots"} ${slots.join(", ")}: not in the stored readings`]);

/** Why the other auctions have no dot, one sentence a reason. */
export function unpricedWords(view: GossipPrices): string[] {
  const some = (n: number, words: string) => (n > 0 ? [`${countText(n)} ${n === 1 ? "auction" : "auctions"} ${words}`] : []);
  return [...some(view.unsold, "sold to nobody: no price"), ...some(view.waiting, "waiting for the next one: no price yet"), ...some(view.unread, "without a price: neither stored nor given by the next one")];
}
