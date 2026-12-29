import type { Hip3DexsLiveMarkets, Hip3HistoryData, Hip3LiveMarket, Hip3RegistrationsByMonth } from "@/services/hip3";
import { MIN_LIVE_MARKETS, symmetricEdge } from "../dex/charts-model";
import { lastFullMonth, monthParts, type MonthParts } from "../shared/months";
import { medianOf, turnoverOf, TURNOVER_OI_FLOOR_USD } from "../shared/turnover";

/** The pure model of the charts of the HIP-3 DEXs tab. An unknown figure is `null`, never 0. */

/** One line a colour of the page: the DEXs past this count are said, not drawn. */
export const TURNOVER_LINES = 4;

export interface DexTurnoverLine {
  dex: string;
  /** One value per day of `days`. */
  values: Array<number | null>;
  /** The latest day that has a value. */
  last: { day: string; value: number } | null;
  median: number | null;
  points: number;
}

export interface DexTurnover {
  /** The full UTC days drawn, from the first one any DEX has a row for. */
  days: string[];
  lines: DexTurnoverLine[];
  /** DEXs with rows whose open interest never reached the floor. */
  underFloor: string[];
  /** Days on which at least one drawn DEX is a gap because its open interest was under the floor. */
  underFloorDays: number;
  /** Halted DEXs that have rows in the window: not drawn. */
  halted: number;
  /** DEXs that could be drawn past the colours of the page. */
  beyond: number;
  missingDays: number;
}

/**
 * The turnover of each DEX that is not halted, day by day. The day in progress is left out. A day under the open interest
 * floor, or with no row, is a gap. `order` is the colour order of the page; DEXs it does not name follow by volume.
 */
export function dexTurnover(data: Hip3HistoryData, order: readonly string[], floorUsd = TURNOVER_OI_FLOOR_USD): DexTurnover {
  const running = data.incomplete?.day;
  const kept = data.days.flatMap((day, index) => (day === running ? [] : [index]));
  const rowed = data.dexes.filter((series) => series.volumeUsd.length === data.days.length && series.oiUsd.length === data.days.length);
  const has = (series: (typeof rowed)[number], index: number) => series.volumeUsd[index] !== null && series.oiUsd[index] !== null;
  const first = kept.findIndex((index) => rowed.some((series) => series.status !== "halted" && has(series, index)));
  const indexes = first < 0 ? [] : kept.slice(first);
  const days = indexes.map((index) => data.days[index]);
  const volumeOf = (series: (typeof rowed)[number]) => indexes.reduce((sum, index) => sum + (series.volumeUsd[index] ?? 0), 0);
  const rank = (dex: string) => (order.indexOf(dex) < 0 ? order.length : order.indexOf(dex));

  const active = rowed.filter((series) => series.status !== "halted" && indexes.some((index) => has(series, index))).sort((a, b) => rank(a.dex) - rank(b.dex) || volumeOf(b) - volumeOf(a) || a.dex.localeCompare(b.dex));
  const read = active.map((series) => {
    const values = indexes.map((index) => turnoverOf(series.volumeUsd[index], series.oiUsd[index], floorUsd));
    const present = values.filter((value): value is number => value !== null);
    let last: DexTurnoverLine["last"] = null;
    values.forEach((value, at) => {
      if (value !== null) last = { day: days[at], value };
    });
    const under = indexes.filter((index) => has(series, index) && (series.oiUsd[index] as number) < floorUsd);
    return { line: { dex: series.dex, values, last: last as DexTurnoverLine["last"], median: medianOf(present), points: present.length }, under };
  });
  const drawable = read.filter((entry) => entry.line.points > 0);
  const shown = drawable.slice(0, TURNOVER_LINES);
  return {
    days,
    lines: shown.map((entry) => entry.line),
    underFloor: read.filter((entry) => entry.line.points === 0 && entry.under.length > 0).map((entry) => entry.line.dex),
    underFloorDays: new Set(shown.flatMap((entry) => entry.under)).size,
    halted: rowed.filter((series) => series.status === "halted" && kept.some((index) => has(series, index))).length,
    beyond: drawable.length - shown.length,
    missingDays: data.coverage.missingDays,
  };
}

/* ------------------------------------------------------------------ */
/* Every live market of every DEX: a lane a DEX                        */
/* ------------------------------------------------------------------ */

export interface LiveDot {
  /** The market id, `xyz:SP500`. */
  id: string;
  value: number;
  volumeUsd: number | null;
  oiUsd: number | null;
}

export interface LiveLane {
  dex: string;
  points: LiveDot[];
  median: number;
}

type LiveDexes = Hip3DexsLiveMarkets["dexes"];

/** One lane a DEX in the order of the answer, of the markets `value` can place. A DEX with none has no lane. */
function liveLanes(dexes: LiveDexes, value: (market: Hip3LiveMarket) => number | null): LiveLane[] {
  return dexes.flatMap(({ dex, markets }) => {
    const points = markets.flatMap((market) => {
      const at = value(market);
      return at === null ? [] : [{ id: market.market, value: at, volumeUsd: market.volumeUsd, oiUsd: market.oiUsd }];
    });
    return points.length === 0 ? [] : [{ dex, points, median: medianOf(points.map((point) => point.value)) as number }];
  });
}

export interface GapLanes {
  lanes: LiveLane[];
  domain: [number, number];
  drawn: number;
  past: number;
  /** Live markets without both prices. */
  missing: number;
  above: number;
  below: number;
  widest: LiveDot;
}

/** The signed gap of every live market, on the scale of the one-DEX page. Null under `MIN_LIVE_MARKETS` markets with a gap. */
export function gapLanes(dexes: LiveDexes): GapLanes | null {
  const lanes = liveLanes(dexes, (market) => market.gapBp);
  const dots = lanes.flatMap((lane) => lane.points);
  if (dots.length < MIN_LIVE_MARKETS) return null;
  const values = dots.map((dot) => dot.value);
  const edge = symmetricEdge(values);
  return {
    lanes,
    domain: [-edge, edge],
    drawn: dots.length,
    past: values.filter((value) => Math.abs(value) > edge).length,
    missing: dexes.reduce((sum, entry) => sum + entry.markets.length, 0) - dots.length,
    above: values.filter((value) => value > 0).length,
    below: values.filter((value) => value < 0).length,
    widest: dots.reduce((best, dot) => (Math.abs(dot.value) > Math.abs(best.value) ? dot : best), dots[0]),
  };
}

/** The least decades the log scale spans: under it the ticks of the kit would fall between two powers of ten. */
const MIN_DECADES = 6;

export interface VolumeLanes {
  /** Values in dollars: the drawing places `log10(value) - base`. */
  lanes: LiveLane[];
  /** The power of ten the scale starts at, and the powers it spans. */
  base: number;
  decades: number;
  drawn: number;
  /** Live markets that traded nothing, and those whose volume was not read: a log scale has no place for them. */
  noVolume: number;
  unread: number;
  /** For each DEX drawn: the part of its volume in its largest market. */
  largest: Array<{ dex: string; market: string; share: number }>;
}

/** The rolling 24 h volume of every live market. Null under `MIN_LIVE_MARKETS` markets that traded. */
export function volumeLanes(dexes: LiveDexes): VolumeLanes | null {
  const lanes = liveLanes(dexes, (market) => (market.volumeUsd !== null && market.volumeUsd > 0 ? market.volumeUsd : null));
  const values = lanes.flatMap((lane) => lane.points.map((point) => point.value));
  if (values.length < MIN_LIVE_MARKETS) return null;
  const all = dexes.flatMap((entry) => entry.markets);
  const base = Math.floor(Math.log10(Math.min(...values)));
  return {
    lanes,
    base,
    decades: Math.max(MIN_DECADES, Math.ceil(Math.log10(Math.max(...values))) - base),
    drawn: values.length,
    noVolume: all.filter((market) => market.volumeUsd === 0).length,
    unread: all.filter((market) => market.volumeUsd === null).length,
    largest: lanes.map((lane) => {
      const top = lane.points.reduce((best, point) => (point.value > best.value ? point : best), lane.points[0]);
      return { dex: lane.dex, market: top.id, share: top.value / lane.points.reduce((sum, point) => sum + point.value, 0) };
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Markets added by month                                              */
/* ------------------------------------------------------------------ */

export interface MonthDex {
  dex: string | null;
  count: number;
}

export interface MarketsAdded extends MonthParts {
  months: string[];
  /** Markets registered each month, all DEXs. */
  totals: number[];
  total: number;
  /** One series a DEX of `own` (the colours of the page), then the others together. */
  own: Array<{ dex: string; values: number[] }>;
  rest: number[];
  /** The DEXs in `rest` that added a market. */
  restDexes: Array<string | null>;
  /** The DEXs of each month that added a market, the most first. */
  byMonth: MonthDex[][];
  lastFull: number | null;
}

/** The DEXs with a colour of their own on the page. */
export const OWN_COLOURS = 4;

/** The registrations that succeeded, by month and DEX. `order` is the colour order of the page. Null with no month. */
export function marketsAdded(data: Hip3RegistrationsByMonth, order: readonly string[], readAt: number | null): MarketsAdded | null {
  const { months, registered, byDex, firstAt } = data;
  if (months.length === 0) return null;
  const coloured = order.slice(0, OWN_COLOURS);
  const own = coloured.flatMap((dex) => {
    const series = byDex.find((entry) => entry.dex === dex);
    return series && series.registered.some((n) => n > 0) ? [{ dex, values: months.map((_, i) => series.registered[i] ?? 0) }] : [];
  });
  const others = byDex.filter((entry) => (entry.dex === null || !coloured.includes(entry.dex)) && entry.registered.some((n) => n > 0));
  const parts = monthParts(months, firstAt, readAt);
  return {
    ...parts,
    months: [...months],
    totals: months.map((_, i) => registered[i] ?? 0),
    total: registered.reduce((sum, n) => sum + n, 0),
    own,
    rest: months.map((_, i) => others.reduce((sum, entry) => sum + (entry.registered[i] ?? 0), 0)),
    restDexes: others.map((entry) => entry.dex),
    byMonth: months.map((_, i) =>
      byDex
        .map((entry) => ({ dex: entry.dex, count: entry.registered[i] ?? 0 }))
        .filter((entry) => entry.count > 0)
        .sort((a, b) => b.count - a.count || String(a.dex).localeCompare(String(b.dex)))
    ),
    lastFull: lastFullMonth(months, parts),
  };
}
