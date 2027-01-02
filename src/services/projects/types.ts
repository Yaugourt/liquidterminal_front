import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { projectsHistorySchema, type ProjectsHistory } from "./history-types";

/**
 * Contract of `GET /projects/overview`: the front's own copy of the backend schema (`src/contracts/projects/overview.ts`
 * in the API repo). `scripts/check-projects-contract.mjs` parses the recorded answers with it.
 *
 * The directory is content typed by moderators or imported: a count is a number of rows of our list, never the size of
 * the ecosystem. The figures of `byValue` come from a third-party index (`origin: 'third-party-index'`, no source of
 * ours in `source`): they are labelled as such, never summed with ours nor across rows.
 *
 * Units: times are epoch milliseconds, shares are fractions, money is US dollars. Absence is `null`, never 0.
 */

export type { Block };

const count = z.int();
const nullableNumber = z.nullable(z.number());
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));

export const asOfSchema = z.object({ directoryAt: z.nullable(count), indexAt: z.nullable(count) });
export type ProjectsAsOf = z.infer<typeof asOfSchema>;

/** `glance`: the directory at a glance. Each figure is said here once. */
export const glanceSchema = z.object({
  listed: count,
  addedLast30d: count,
  lastBatch: z.nullable(z.object({ day, added: count })),
  categories: count,
  linkedToIndex: count,
  sitesListed: count,
  /** No link check exists yet: always null. */
  sitesChecked: z.nullable(count),
  lastWriteAt: z.nullable(count),
  /** Null when the count could not be read (the block is then `partial`). */
  publicGoodsApproved: z.nullable(count),
});
export type ProjectsGlance = z.infer<typeof glanceSchema>;

export const categoryRowSchema = z.object({ label: z.string(), ids: z.array(count), projects: count });
export type ProjectsCategoryRow = z.infer<typeof categoryRowSchema>;

/** `byCategory`: every category with its rows, the largest first. A row with two categories counts in both. */
export const byCategorySchema = z.object({ rows: z.array(categoryRowSchema), uncategorized: count });
export type ProjectsByCategory = z.infer<typeof byCategorySchema>;

export const batchSchema = z.object({ day, added: count });
export type ProjectsBatch = z.infer<typeof batchSchema>;

/** `batches`: the creation days, the newest first. Rows arrive in batches: an import, not a launch. */
export const batchesSchema = z.object({
  rows: z.array(batchSchema),
  /** The days with the most rows over every creation day, which may be older than those of `rows`; missing from an older back. */
  largest: z.optional(z.array(batchSchema)),
  days: count,
});
export type ProjectsBatches = z.infer<typeof batchesSchema>;

/**
 * Why a linked project has no change over 7 days. The change is that of the days we store, on Hyperliquid alone. The first
 * two are of an older back, which relayed the index's own change: `withStoredChanges` never lets that one through.
 */
export const INDEX_GAPS = ["not_reported", "several_chains", "not_stored", "not_read", "small_before"] as const;
export type IndexGap = (typeof INDEX_GAPS)[number];

/** A linked row with its figures in the third-party index. `title` and `categories` are directory data: shown in their cell only. */
export const indexRowSchema = z.object({
  projectId: count,
  title: z.string(),
  logo: z.nullable(z.string()),
  categories: z.array(z.string()),
  hlTvl: z.number(),
  /** Products of the index the figure adds up; null when not in the copy. */
  products: z.nullable(count),
  change7d: nullableNumber,
  change7dGap: z.nullable(z.enum(INDEX_GAPS)),
  fees24h: nullableNumber,
});
export type ProjectsIndexRow = z.infer<typeof indexRowSchema>;

/** `byValue`: the linked rows by value deposited on Hyperliquid, as the index reports it. A list, not a ranking. */
export const byValueSchema = z.object({
  origin: z.literal("third-party-index"),
  rows: z.array(indexRowSchema),
  linked: count,
  withTvl: count,
  underFloor: count,
  /** Fees above zero over 24 hours, with a TVL or not. */
  withFees: count,
  /** The last day of every change over 7 days; null when no stored day can be used, missing from an older back. */
  change7dTo: z.optional(z.nullable(day)),
  floorUsd: z.number(),
});
export type ProjectsByValue = z.infer<typeof byValueSchema>;

/** A project over the window: its TVL on Hyperliquid at both ends and the change between them, a fraction. */
export const moveRowSchema = z.object({ projectId: count, title: z.string(), logo: z.nullable(z.string()), fromUsd: z.number(), toUsd: z.number(), change: z.number() });
export type ProjectsMoveRow = z.infer<typeof moveRowSchema>;

/** `moves`: the change of each linked row's TVL on Hyperliquid over 30 days (the index's figure) beside HYPE's own (Hyperliquid's daily closes). Read once a day. */
export const movesSchema = z.object({
  origin: z.literal("third-party-index"),
  /** Both ends are 00:00 UTC. */
  from: count,
  to: count,
  days: count,
  hype: z.object({ fromUsd: z.number(), toUsd: z.number(), change: z.number() }),
  /** The largest rise first. */
  rows: z.array(moveRowSchema),
  floorUsd: z.number(),
  /** Under the floor at the start of the window, without a point on one of the two days, and not read: no row. */
  underFloor: count,
  withoutPoint: count,
  notRead: count,
});
export type ProjectsMoves = z.infer<typeof movesSchema>;

/**
 * The changes over 7 days of an answer that says which day they end on. One that does not is of an older back: its changes
 * are the index's own, unchecked, which can contradict the index's daily figures. They are left out, never shown.
 */
export const withStoredChanges = <R extends { change7d: number | null; change7dGap: IndexGap | null }>(row: R, to: string | null | undefined): R =>
  to === undefined && row.change7d !== null ? { ...row, change7d: null, change7dGap: "not_stored" } : row;

/** The blocks of the answer, with their schema: the contract check walks it. */
export const PROJECTS_OVERVIEW_BLOCK_SCHEMAS = {
  glance: blockSchema(glanceSchema),
  byCategory: blockSchema(byCategorySchema),
  batches: blockSchema(batchesSchema),
  byValue: blockSchema(byValueSchema),
  moves: blockSchema(movesSchema),
  history: blockSchema(projectsHistorySchema),
} as const;

/** The part of the answer that must be right for it to be read at all. */
export const projectsOverviewEnvelopeSchema = z.object({ asOf: asOfSchema });

/** What `parseProjectsOverview` hands the page. */
export interface ProjectsOverview {
  asOf: ProjectsAsOf;
  glance: Block<ProjectsGlance>;
  byCategory: Block<ProjectsByCategory>;
  batches: Block<ProjectsBatches>;
  byValue: Block<ProjectsByValue>;
  moves: Block<ProjectsMoves>;
  /** Unavailable with no reason when the answer is from before the days were stored. */
  history: Block<ProjectsHistory>;
}

/** The reasons a block can carry that the page words. */
export const PROJECTS_REASON = {
  directoryUnavailable: "PROJECTS_DIRECTORY_UNAVAILABLE",
  indexUnavailable: "PROJECTS_INDEX_UNAVAILABLE",
  indexStale: "PROJECTS_INDEX_STALE",
  movesNoCopy: "PROJECTS_MOVES_NO_COPY",
  movesPartial: "PROJECTS_MOVES_PARTIAL",
  movesStale: "PROJECTS_MOVES_STALE",
  movesOff: "PROJECTS_MOVES_OFF",
  historyNoDays: "PROJECTS_HISTORY_NO_DAYS",
  historyNotRead: "PROJECTS_HISTORY_NOT_READ",
  historyOff: "PROJECTS_HISTORY_OFF",
  historyStale: "PROJECTS_HISTORY_STALE",
  historyNoHype: "PROJECTS_HISTORY_NO_HYPE",
  historyNoSeries: "PROJECTS_HISTORY_NO_SERIES",
  publicGoodsUnavailable: "PROJECTS_PUBLIC_GOODS_UNAVAILABLE",
} as const;
