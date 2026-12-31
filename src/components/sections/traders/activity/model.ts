import type { ActiveDays, ActiveRow, ActivityHours, ActivityPoint, ActivitySeries, ActivitySeriesWindow, Block, BtcDays } from "@/services/traders";

const HOUR = 3_600_000;

/** Height of the charts of the page in Both, px: the two of a row end level. */
export const DAY_CHART_HEIGHT = 252;

export const SERIES_OPTIONS: ReadonlyArray<{ value: ActivitySeriesWindow; label: string }> = [
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
  { value: "all", label: "All kept" },
];
export const HOURS_OPTIONS: ReadonlyArray<{ value: `${ActivityHours}`; label: string }> = [
  { value: "1", label: "1h" },
  { value: "4", label: "4h" },
  { value: "12", label: "12h" },
  { value: "24", label: "24h" },
  { value: "168", label: "7d" },
];
export const HOURS_TEXT: Record<ActivityHours, string> = { 1: "1h", 4: "4h", 12: "12h", 24: "24h", 168: "7d" };
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** One slot per hour from the first point to the last, a missing hour `null`: the line never joins a gap. */
export function seriesSlots(series: ActivitySeries): { times: number[]; values: Array<number | null> } {
  const byTime = new Map(series.points.map((p: ActivityPoint) => [p.time, p.value]));
  const first = series.points[0]?.time;
  const last = series.points[series.points.length - 1]?.time;
  const times: number[] = [];
  if (first !== undefined && last !== undefined) for (let t = first; t <= last; t += HOUR) times.push(t);
  return { times, values: times.map((t) => byTime.get(t) ?? null) };
}

/** The count of one whole UTC day. */
export interface DayCount {
  /** The day's first moment, epoch ms. */
  day: number;
  /** 0 is Monday. */
  weekday: number;
  value: number;
}

const DAY = 24 * HOUR;

/**
 * The addresses that traded in each UTC day. A sample counts the 24 hours BEFORE it, so only the sample of 23:00, last
 * written a few minutes before midnight, covers one UTC day and nothing of the day before: the mean of a day's 24
 * samples would mix it half and half with the previous day (a Monday would carry its Sunday). A day without that
 * sample, or whose last hour is still being written, is left out.
 */
export function dayCounts(series: ActivitySeries): DayCount[] {
  return series.points
    .filter((point) => point.time % DAY === 23 * HOUR && point.time !== series.hourInProgress)
    .map((point) => {
      const day = point.time - 23 * HOUR;
      return { day, weekday: (new Date(day).getUTCDay() + 6) % 7, value: point.value };
    });
}

/** Days between the first and the last day counted that have no count. */
export const missingDays = (days: readonly DayCount[]) => (days.length > 0 ? Math.round((days[days.length - 1].day - days[0].day) / DAY) + 1 - days.length : 0);

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

export interface WeekdayHabit {
  weekday: number;
  days: DayCount[];
  median: number;
}

/** The days grouped by weekday, Monday first, with their median: one busy Friday does not make Friday busy. */
export function weekdayHabits(days: readonly DayCount[]): WeekdayHabit[] {
  return WEEKDAYS.flatMap((_, weekday) => {
    const own = days.filter((day) => day.weekday === weekday);
    const middle = median(own.map((day) => day.value));
    return middle === null ? [] : [{ weekday, days: own, median: middle }];
  });
}

/** The last day counted against the median of the EARLIER same weekdays (itself left out); null under three of them. */
export function lastAgainstUsual(days: readonly DayCount[]): { last: DayCount; usual: number; over: number } | null {
  const last = days[days.length - 1];
  if (!last) return null;
  const before = days.filter((day) => day.weekday === last.weekday && day.day !== last.day).map((day) => day.value);
  const usual = median(before);
  return usual === null || before.length < 3 ? null : { last, usual, over: before.length };
}

/** The days of `GET /traders/days` as the weekday drawing reads them. */
export const asDayCounts = (rows: ActiveDays["rows"]): DayCount[] => rows.map(({ day, count }) => ({ day, weekday: (new Date(day).getUTCDay() + 6) % 7, value: count }));

/** The least earlier days of a weekday that make its median a habit. */
const HABIT_FROM = 3;

/** One closed day against its own weekday and against the day before. */
export interface JudgedDay extends DayCount {
  /** Median of the EARLIER same weekdays; null under three of them. */
  usual: number | null;
  over: number;
  /** The count against that median, a fraction: +0.1 is 10% more than usual. */
  against: number | null;
  /** The change on the day before, a fraction; null when that day has no count. */
  onDayBefore: number | null;
}

/** Each day against the median of its weekday before it: what a reader could have known that day, never a later one. */
export function judgedDays(days: readonly DayCount[]): JudgedDay[] {
  const byDay = new Map(days.map((day) => [day.day, day.value]));
  return days.map((day) => {
    const before = days.filter((other) => other.weekday === day.weekday && other.day < day.day).map((other) => other.value);
    const usual = before.length >= HABIT_FROM ? median(before) : null;
    const previous = byDay.get(day.day - DAY);
    return { ...day, usual, over: before.length, against: usual ? day.value / usual - 1 : null, onDayBefore: previous ? day.value / previous - 1 : null };
  });
}

/** One closed day: how much Bitcoin moved, either way, and how many addresses traded. */
export interface MoveDay {
  day: number;
  /** The close against the close of the day before, a fraction. */
  move: number;
  count: number;
}

/** The days that have a count and two BTC closes in a row. */
export function moveDays(active: ActiveDays["rows"], btc: BtcDays["rows"]): MoveDay[] {
  const closes = new Map(btc.map(({ day, close }) => [day, close]));
  return active.flatMap(({ day, count }) => {
    const [close, before] = [closes.get(day), closes.get(day - DAY)];
    return close && before ? [{ day, move: close / before - 1, count }] : [];
  });
}

/** Under this many days the two halves are not compared: a median of five days is an anecdote. */
const HALVES_FROM = 14;

const WORST_FIRST = ["unavailable", "stale", "partial", "ok"] as const;

/**
 * The two blocks "BTC moves against traders" stands on, as one: the sources of both, the older of their read times and the
 * worse of their states. A count that is old or was not read is never passed off under the date of the closes.
 */
export function movesBlock(active: Block<ActiveDays>, btc: Block<BtcDays>): Block<BtcDays> {
  const both = [active, btc];
  const times = both.flatMap(({ readAt }) => (readAt === null ? [] : [readAt]));
  return {
    status: WORST_FIRST.find((status) => both.some((block) => block.status === status)) ?? "ok",
    readAt: times.length > 0 ? Math.min(...times) : null,
    source: [...new Set(both.flatMap(({ source }) => source))],
    reasons: both.flatMap(({ reasons }) => reasons ?? []),
    data: active.data && btc.data,
  };
}

/** The days cut in two at the median move, whichever way it went, with the median count of each half; null under `HALVES_FROM` days. */
export function moveHalves(days: readonly MoveDay[]) {
  const cut = days.length < HALVES_FROM ? null : median(days.map(({ move }) => Math.abs(move)));
  if (cut === null) return null;
  const half = (list: readonly MoveDay[]) => ({ days: list.length, median: median(list.map(({ count }) => count)) });
  return { cut, calm: half(days.filter(({ move }) => Math.abs(move) < cut)), moving: half(days.filter(({ move }) => Math.abs(move) >= cut)) };
}

/** The classes of the number of markets an address traded in, by their bounds. */
export const MARKET_CLASSES = [
  { key: "1", label: "1", mark: "1", min: 0, max: 1 },
  { key: "2to5", label: "2 to 5", mark: "2-5", min: 2, max: 5 },
  { key: "6to10", label: "6 to 10", mark: "6-10", min: 6, max: 10 },
  { key: "11to20", label: "11 to 20", mark: "11-20", min: 11, max: 20 },
  { key: "21to50", label: "21 to 50", mark: "21-50", min: 21, max: 50 },
  { key: "51to100", label: "51 to 100", mark: "51-100", min: 51, max: 100 },
  { key: "101to200", label: "101 to 200", mark: "101-200", min: 101, max: 200 },
  { key: "201plus", label: "Over 200", mark: "201+", min: 201, max: Number.POSITIVE_INFINITY },
] as const;

/** The rows read in classes of markets: how many addresses, and the fills and the volume they add up to. */
export const marketClasses = (rows: readonly ActiveRow[]) =>
  MARKET_CLASSES.map((c) => {
    const own = rows.filter((row) => row.markets >= c.min && row.markets <= c.max);
    return { ...c, addresses: own.length, fills: own.reduce((sum, row) => sum + row.fills, 0), volume: own.reduce((sum, row) => sum + row.volume, 0) };
  });
