import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { orMissing } from "@/services/api/optional-route";
import { blockSchema } from "@/services/perps/types";

/**
 * `GET /spot/perp-gap` (API repo: `src/contracts/spot/perp-gap.ts`): per closed UTC hour, the closing price of a spot pair and
 * of the perp of the same asset, 7 days. The spot candles are a paid read of the data source, so the service collects nothing
 * until its switch is on: the block is then `unavailable`, reason `OFF`.
 */
export const PERP_GAP_REASON = { OFF: "SPOT_PERP_GAP_OFF", NOT_READ: "SPOT_PERP_GAP_NOT_READ" } as const;

const closes = z.array(z.nullable(z.number()));
const pairSchema = z.object({
  /** The perp market. */
  id: z.string(),
  /** The spot token set against it. */
  token: z.string(),
  /** Start of the hour of the first point; point `i` is `t0 + i` hours. */
  t0: z.int(),
  spot: closes,
  perp: closes,
});
export type PerpGapPair = z.infer<typeof pairSchema>;

const dataSchema = z.object({ pairs: z.array(pairSchema) });

export const perpGapSchema = z.object({ block: blockSchema(dataSchema) });
/** `block` is null when the back has no such route. */
export interface PerpGap {
  block: z.infer<typeof perpGapSchema>["block"] | null;
}

export const fetchPerpGap = (signal?: AbortSignal): Promise<PerpGap> =>
  withErrorHandling(
    () =>
      orMissing<PerpGap>(async () => {
        const response = await get<{ data: unknown }>(ENDPOINTS.SPOT_PERP_GAP, undefined, { signal, retryOnError: false });
        return perpGapSchema.parse(response.data);
      }, { block: null }),
    "fetching the spot and perp prices"
  );

/** One point is added an hour: a read every ten minutes is mostly a 304 (docs/DATA_BUDGET.md FR-299). */
export const PERP_GAP_POLL_MS = 600_000;
export const usePerpGap = () => useDataFetching<PerpGap>({ fetchFn: fetchPerpGap, refreshInterval: PERP_GAP_POLL_MS, dependencies: [], maxRetries: 0 });
