import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

/**
 * Contract of `GET /traders/activity`: the front's copy of the backend schema (`src/contracts/traders/activity.ts` in the
 * API repo). Counts are addresses with at least one fill (the data source); the hourly series is the API's own sampling
 * of the 24 h count, over a window that ends at the last sample kept. Times are epoch milliseconds, shares fractions,
 * `changePct` and `change.pct` percents. A figure that is not known is `null` with its reason.
 */

const int = z.int();
const nullableNumber = z.nullable(z.number());

export const ACTIVITY_SERIES_WINDOWS = ["7d", "30d", "all"] as const;
export type ActivitySeriesWindow = (typeof ACTIVITY_SERIES_WINDOWS)[number];
export const ACTIVITY_HOURS = [1, 4, 12, 24, 168] as const;
export type ActivityHours = (typeof ACTIVITY_HOURS)[number];

export const activityRequestSchema = z.object({ series: z.enum(ACTIVITY_SERIES_WINDOWS), hours: int });
const rankedCount = z.object({ count: int, rankedAt: z.nullable(int) });

export const activityGlanceSchema = z.object({
  traded24h: z.nullable(z.object({ count: int, changePct: nullableNumber, readAt: int })),
  traded7d: z.nullable(rankedCount),
  traded30d: z.nullable(rankedCount),
  tradedAll: z.nullable(rankedCount),
  shares: z.object({ dayOfWeek: nullableNumber, weekOfMonth: nullableNumber, monthOfAll: nullableNumber }),
});
export type ActivityGlance = z.infer<typeof activityGlanceSchema>;

const point = z.object({ time: int, value: z.number() });
export type ActivityPoint = z.infer<typeof point>;

export const activitySeriesSchema = z.object({
  window: z.enum(ACTIVITY_SERIES_WINDOWS),
  points: z.array(point),
  hourInProgress: z.nullable(int),
  peak: z.nullable(point),
  low: z.nullable(point),
  change: z.nullable(z.object({ from: point, to: point, pct: nullableNumber })),
  gaps: z.array(z.object({ from: int, hours: int })),
  missingHours: int,
  keptFrom: int,
  keptDays: int,
});
export type ActivitySeries = z.infer<typeof activitySeriesSchema>;

export const activityWeekdaySchema = z.object({
  daysComplete: int,
  days: z.array(z.object({ weekday: int, days: int, mean: z.number() })),
});
export type ActivityWeekday = z.infer<typeof activityWeekdaySchema>;

export const activeRowSchema = z.object({
  vault: z.nullable(z.boolean()),
  name: z.nullable(z.string()),
  rank: int,
  address: z.string(),
  fills: int,
  volume: z.number(),
  markets: int,
  fillsPerMinute: z.number(),
  lastFill: z.nullable(int),
});
export type ActiveRow = z.infer<typeof activeRowSchema>;
export const activityMostActiveSchema = z.object({ hours: int, rowsRead: int, rows: z.array(activeRowSchema) });
export type ActivityMostActive = z.infer<typeof activityMostActiveSchema>;

export const TRADERS_ACTIVITY_BLOCK_SCHEMAS = {
  glance: blockSchema(activityGlanceSchema),
  series: blockSchema(activitySeriesSchema),
  weekday: blockSchema(activityWeekdaySchema),
  mostActive: blockSchema(activityMostActiveSchema),
};
export const tradersActivityEnvelopeSchema = z.object({ request: activityRequestSchema });

export interface TradersActivity {
  request: z.infer<typeof activityRequestSchema>;
  glance: Block<ActivityGlance>;
  series: Block<ActivitySeries>;
  weekday: Block<ActivityWeekday>;
  mostActive: Block<ActivityMostActive>;
}

export interface ActivityQuery {
  series: ActivitySeriesWindow;
  hours: ActivityHours;
}
