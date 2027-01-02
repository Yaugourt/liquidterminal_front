import * as z from "@/lib/zod-mini";
import { useCallback } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import {
  ownPublicGoodSchema,
  paginationSchema,
  PUBLIC_GOODS_PAGE_SIZE,
  publicGoodRowSchema,
  publicGoodsSummarySchema,
  type OwnPublicGood,
  type PublicGoodRow,
  type PublicGoodsPage,
  type PublicGoodsQuery,
  type PublicGoodsSummary,
} from "./publicgoods-types";

interface Envelope {
  data: unknown;
  pagination?: unknown;
}

/** The rows of a page that fit their schema; one that does not is left out rather than failing the list. */
function readRows<T>(schema: z.ZodMiniType<T>, value: unknown): T[] {
  return (Array.isArray(value) ? value : []).flatMap((row) => {
    const parsed = schema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

export const fetchPublicGoodsSummary = async (signal?: AbortSignal): Promise<PublicGoodsSummary> =>
  withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PUBLIC_GOODS_SUMMARY, undefined, { signal, retryOnError: false });
    return publicGoodsSummarySchema.parse(response.data);
  }, "fetching the public goods summary");

/** One page of the approved entries, filtered and sorted by the back. */
export const fetchApprovedPublicGoods = async (query: PublicGoodsQuery, signal?: AbortSignal): Promise<PublicGoodsPage<PublicGoodRow>> =>
  withErrorHandling(async () => {
    const params: Record<string, string> = { status: "approved", page: String(query.page), limit: String(PUBLIC_GOODS_PAGE_SIZE), sort: query.sort, order: query.sort === "name" ? "asc" : "desc" };
    if (query.search.trim()) params.search = query.search.trim();
    if (query.category) params.category = query.category;
    if (query.stage) params.developmentStatus = query.stage;
    const response = await get<Envelope>(ENDPOINTS.PUBLIC_GOODS, params, { signal, retryOnError: false });
    return { rows: readRows(publicGoodRowSchema, response.data), pagination: paginationSchema.parse(response.pagination) };
  }, "fetching the approved public goods");

/** The signed-in visitor's own entries. */
export const fetchMyPublicGoods = async (page: number, signal?: AbortSignal): Promise<PublicGoodsPage<OwnPublicGood>> =>
  withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PUBLIC_GOODS_MINE, { page: String(page), limit: String(PUBLIC_GOODS_PAGE_SIZE) }, { signal, retryOnError: false });
    return { rows: readRows(ownPublicGoodSchema, response.data), pagination: paginationSchema.parse(response.pagination) };
  }, "fetching my public goods");

/** The summary is read again this often (docs/DATA_BUDGET.md BK-R-98: built at most every minute). */
export const PUBLIC_GOODS_POLL_MS = 300_000;

export function usePublicGoodsSummary() {
  return useDataFetching<PublicGoodsSummary>({ fetchFn: fetchPublicGoodsSummary, refreshInterval: PUBLIC_GOODS_POLL_MS, dependencies: [], maxRetries: 0 });
}

export function useApprovedPublicGoods(query: PublicGoodsQuery) {
  const key = JSON.stringify(query);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fetchFn = useCallback((signal?: AbortSignal) => fetchApprovedPublicGoods(query, signal), [key]);
  return useDataFetching<PublicGoodsPage<PublicGoodRow>>({ fetchFn, refreshInterval: PUBLIC_GOODS_POLL_MS, dependencies: [key], maxRetries: 0 });
}

/** Read only when `enabled` (a signed-in visitor): otherwise nothing is asked. */
export function useMyPublicGoods(page: number, enabled: boolean) {
  const fetchFn = useCallback(
    (signal?: AbortSignal) => (enabled ? fetchMyPublicGoods(page, signal) : Promise.resolve<PublicGoodsPage<OwnPublicGood>>({ rows: [], pagination: { total: 0, page: 1, limit: PUBLIC_GOODS_PAGE_SIZE, totalPages: 0 } })),
    [page, enabled]
  );
  return useDataFetching<PublicGoodsPage<OwnPublicGood>>({ fetchFn, refreshInterval: 0, dependencies: [page, enabled], maxRetries: 0 });
}
