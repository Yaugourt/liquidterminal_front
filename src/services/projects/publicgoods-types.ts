import * as z from "@/lib/zod-mini";

/**
 * What the Public goods tab reads: the counts of approved entries (`GET /publicgoods/summary`), the approved list
 * (`GET /publicgoods`, paginated by the back) and, for a signed-in visitor, their own entries
 * (`GET /publicgoods/my-submissions`). A public answer never carries the contacts nor the submitting account; the
 * submitter never gets the moderator's internal notes, only `rejectionReason` (Q290).
 */

const count = z.int();
export const DEVELOPMENT_STAGES = ["IDEA", "DEVELOPMENT", "BETA", "PRODUCTION"] as const;
export type DevelopmentStage = (typeof DEVELOPMENT_STAGES)[number];

export const publicGoodsSummarySchema = z.object({
  readAt: count,
  approved: count,
  categories: z.array(z.object({ category: z.string(), count })),
  developmentStatus: z.array(z.object({ status: z.string(), count })),
});
export type PublicGoodsSummary = z.infer<typeof publicGoodsSummarySchema>;

/** The columns of an approved entry the list shows. Other columns may come and are not read. */
export const publicGoodRowSchema = z.object({
  id: count,
  name: z.string(),
  category: z.string(),
  githubUrl: z.string(),
  websiteUrl: z.optional(z.nullable(z.string())),
  developmentStatus: z.enum(DEVELOPMENT_STAGES),
  leadDeveloperName: z.optional(z.string()),
  submittedAt: z.string(),
  status: z.string(),
});
export type PublicGoodRow = z.infer<typeof publicGoodRowSchema>;

/** An entry as its submitter sees it: its review state and, when refused, the reason written for them. */
export const ownPublicGoodSchema = z.object({
  id: count,
  name: z.string(),
  category: z.string(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  submittedAt: z.string(),
  reviewedAt: z.optional(z.nullable(z.string())),
  rejectionReason: z.optional(z.nullable(z.string())),
});
export type OwnPublicGood = z.infer<typeof ownPublicGoodSchema>;

export const paginationSchema = z.object({ total: count, page: count, limit: count, totalPages: count });
export type PublicGoodsPagination = z.infer<typeof paginationSchema>;

export interface PublicGoodsPage<T> {
  rows: T[];
  pagination: PublicGoodsPagination;
}

export type PublicGoodsSort = "submittedAt" | "name";

export interface PublicGoodsQuery {
  search: string;
  category: string | null;
  stage: DevelopmentStage | null;
  sort: PublicGoodsSort;
  page: number;
}

/** Rows per page of the public goods list. */
export const PUBLIC_GOODS_PAGE_SIZE = 25;
