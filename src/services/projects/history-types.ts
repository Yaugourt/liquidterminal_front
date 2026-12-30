import * as z from "@/lib/zod-mini";

/**
 * The stored days of the linked projects: the front's own copy of `src/contracts/projects/history.ts` in the API repo. One
 * TVL on Hyperliquid at 00:00 UTC a day, from a third-party index, kept by us. Counted in HYPE means divided by HYPE's
 * price at the same instant: a deposit made in HYPE keeps its count when the price moves, one in stablecoins does not.
 */

const count = z.int();
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));
const series = z.array(z.nullable(z.number()));

/** One project between its best stored day and the last one. `share` is now over the best, 0 to 1. */
export const projectsPeakRowSchema = z.object({ projectId: count, title: z.string(), logo: z.nullable(z.string()), nowUsd: z.number(), peakUsd: z.number(), peakDay: day, firstDay: day, share: z.number() });
export type ProjectsPeakRow = z.infer<typeof projectsPeakRowSchema>;

/** One project at each of the `weekDays`, and its change over each week once counted in HYPE. */
export const projectsWeekRowSchema = z.object({ projectId: count, title: z.string(), logo: z.nullable(z.string()), usd: series, changes: series });
export type ProjectsWeekRow = z.infer<typeof projectsWeekRowSchema>;

export const projectsHistorySchema = z.object({
  origin: z.literal("third-party-index"),
  to: day,
  floorUsd: z.number(),
  peaks: z.array(projectsPeakRowSchema),
  underFloor: count,
  withoutPoint: count,
  weekDays: z.array(day),
  hype: series,
  weeks: z.array(projectsWeekRowSchema),
});
export type ProjectsHistory = z.infer<typeof projectsHistorySchema>;

/** Every stored day of one project, in dollars and counted in HYPE; null on a day without a point or a price. */
export const projectHistorySchema = z.object({ origin: z.literal("third-party-index"), days: z.array(day), tvlUsd: series, inHype: series });
export type ProjectHistory = z.infer<typeof projectHistorySchema>;
