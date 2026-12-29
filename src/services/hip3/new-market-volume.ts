import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { orMissing } from "@/services/api/optional-route";
import { blockSchema } from "@/services/perps/types";

/**
 * `GET /hip3/new-market-volume` (API repo: `src/contracts/hip3/new-market-volume.ts`): each HIP-3 market's volume on the UTC
 * day 1, 7, 30 and 90 days after it was listed. The older days are a paid read of the data source, so the service collects
 * nothing until its switch is on: the block is then `unavailable`, reason `OFF`.
 */
export const NEW_MARKET_VOLUME_REASON = { OFF: "HIP3_NEW_MARKET_VOLUME_OFF", NOT_READ: "HIP3_NEW_MARKET_VOLUME_NOT_READ" } as const;

const volume = z.nullable(z.number());
const marketSchema = z.object({
  id: z.string(),
  listed: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)),
  /** Null: not reached, not looked up yet, or no figure. */
  d1: volume,
  d7: volume,
  d30: volume,
  d90: volume,
});
export type NewMarket = z.infer<typeof marketSchema>;

const dataSchema = z.object({ markets: z.array(marketSchema), pending: z.int(), fromTable: z.int(), fromCandles: z.int() });
export type NewMarketData = z.infer<typeof dataSchema>;

export const newMarketVolumeSchema = z.object({ block: blockSchema(dataSchema) });
/** `block` is null when the back has no such route. */
export interface NewMarketVolume {
  block: z.infer<typeof newMarketVolumeSchema>["block"] | null;
}

export const fetchNewMarketVolume = (signal?: AbortSignal): Promise<NewMarketVolume> =>
  withErrorHandling(
    () =>
      orMissing<NewMarketVolume>(async () => {
        const response = await get<{ data: unknown }>(ENDPOINTS.HIP3_NEW_MARKET_VOLUME, undefined, { signal, retryOnError: false });
        return newMarketVolumeSchema.parse(response.data);
      }, { block: null }),
    "fetching the volume of new HIP-3 markets"
  );

/** The figures change once a day: a read every ten minutes is mostly a 304 (docs/DATA_BUDGET.md FR-298). */
export const NEW_MARKET_VOLUME_POLL_MS = 600_000;
export const useNewMarketVolume = () => useDataFetching<NewMarketVolume>({ fetchFn: fetchNewMarketVolume, refreshInterval: NEW_MARKET_VOLUME_POLL_MS, dependencies: [], maxRetries: 0 });
