import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { INDEX_GAPS, type ProjectsAsOf } from "./types";

/**
 * Contracts of `GET /projects/directory` and `GET /projects/:slug`: the front's own copy of the backend schema
 * (`src/contracts/projects/catalogue.ts` in the API repo). `scripts/check-projects-contract.mjs` parses the recorded
 * answers with it.
 *
 * A row is content typed by a moderator or imported. Its day is an import day (`addedSameDay` rows share it), never a
 * launch date. The description of a row is never sent. Index figures are on Hyperliquid only; an absent one is `null`
 * and `state` or `change7dGap` says why.
 */

const count = z.int();
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));

export const INDEX_STATES = ["figures", "not_linked", "under_floor", "not_reported", "not_read"] as const;
export type IndexState = (typeof INDEX_STATES)[number];

export const catalogueIndexSchema = z.object({
  state: z.enum(INDEX_STATES),
  hlTvl: z.nullable(z.number()),
  change7d: z.nullable(z.number()),
  change7dGap: z.nullable(z.enum(INDEX_GAPS)),
  fees24h: z.nullable(z.number()),
  products: z.nullable(count),
});
export type CatalogueIndex = z.infer<typeof catalogueIndexSchema>;

export const catalogueRowSchema = z.object({
  id: count,
  slug: z.string(),
  title: z.string(),
  logo: z.nullable(z.string()),
  categories: z.array(z.string()),
  /** `secure` is false for an http address, null when the row gives no scheme. */
  website: z.nullable(z.object({ url: z.string(), host: z.string(), secure: z.nullable(z.boolean()) })),
  links: z.object({ x: z.nullable(z.string()), discord: z.nullable(z.string()), telegram: z.nullable(z.string()) }),
  ticker: z.nullable(z.string()),
  addedDay: day,
  addedSameDay: count,
  index: catalogueIndexSchema,
});
export type CatalogueRow = z.infer<typeof catalogueRowSchema>;

export const DIRECTORY_SORTS = ["name", "added", "category", "tvl"] as const;
export type DirectorySort = (typeof DIRECTORY_SORTS)[number];
export const DIRECTORY_DATA = ["all", "index", "none"] as const;
export type DirectoryData = (typeof DIRECTORY_DATA)[number];
export const DIRECTORY_LIMITS = [25, 50, 100] as const;

export const directoryListSchema = z.object({
  rows: z.array(catalogueRowSchema),
  total: count,
  listed: count,
  page: count,
  pages: count,
  limit: count,
  sort: z.enum(DIRECTORY_SORTS),
  query: z.string(),
  category: z.nullable(z.object({ label: z.string(), unknown: z.boolean() })),
  data: z.enum(DIRECTORY_DATA),
  categories: z.array(z.object({ label: z.string(), count })),
  attached: z.object({ index: count, none: count, withFigures: count }),
});
export type DirectoryList = z.infer<typeof directoryListSchema>;

export const DIRECTORY_BLOCK_SCHEMAS = { list: blockSchema(directoryListSchema) } as const;

export interface ProjectsDirectory {
  asOf: ProjectsAsOf;
  list: Block<DirectoryList>;
}

export const projectFactsSchema = z.object({
  row: catalogueRowSchema,
  sectionLinks: z.array(z.object({ section: z.string(), href: z.string() })),
});
export type ProjectFacts = z.infer<typeof projectFactsSchema>;

export const projectIndexSchema = z.object({
  index: catalogueIndexSchema,
  rank: z.nullable(count),
  withTvl: count,
  linked: count,
  floorUsd: z.number(),
});
export type ProjectIndex = z.infer<typeof projectIndexSchema>;

export const projectNeighboursSchema = z.object({
  category: z.nullable(z.string()),
  rows: z.array(z.object({ slug: z.string(), title: z.string(), logo: z.nullable(z.string()), addedDay: day })),
  total: count,
});
export type ProjectNeighbours = z.infer<typeof projectNeighboursSchema>;

export const PROJECT_PAGE_BLOCK_SCHEMAS = {
  facts: blockSchema(projectFactsSchema),
  index: blockSchema(projectIndexSchema),
  neighbours: blockSchema(projectNeighboursSchema),
} as const;

export interface ProjectPage {
  asOf: ProjectsAsOf;
  facts: Block<ProjectFacts>;
  index: Block<ProjectIndex>;
  neighbours: Block<ProjectNeighbours>;
}

/** What the Directory asks for. Every field has a default the address may leave out. */
export interface DirectoryQuery {
  q: string;
  category: string | null;
  data: DirectoryData;
  sort: DirectorySort;
  page: number;
  limit: (typeof DIRECTORY_LIMITS)[number];
}

export const DEFAULT_DIRECTORY_QUERY: DirectoryQuery = { q: "", category: null, data: "all", sort: "name", page: 1, limit: 50 };
