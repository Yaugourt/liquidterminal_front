import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { orMissing } from "@/services/api/optional-route";
import { blockSchema } from "@/services/perps/types";

/**
 * `GET /hip3/off-hours` (API repo: `src/contracts/hip3/off-hours.ts`): per New York day, the dollars traded on the largest
 * HIP-3 stock markets and the part traded outside New York's regular session. The candles are a paid read of the data
 * source, so the service collects nothing until its switch is on: the block is then `unavailable`, reason `OFF`.
 */
export const OFF_HOURS_REASON = { OFF: "HIP3_OFF_HOURS_OFF", NOT_READ: "HIP3_OFF_HOURS_NOT_READ" } as const;

const daySchema = z.object({
  /** The New York date. */
  day: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)),
  kind: z.enum(["trading", "early", "weekend", "holiday"]),
  volumeUsd: z.number(),
  closedUsd: z.number(),
  markets: z.int(),
});
export type OffHoursDay = z.infer<typeof daySchema>;

const dataSchema = z.object({ days: z.array(daySchema), markets: z.array(z.string()) });
export type OffHoursData = z.infer<typeof dataSchema>;

export const offHoursSchema = z.object({ block: blockSchema(dataSchema) });
/** `block` is null when the back has no such route. */
export interface OffHours {
  block: z.infer<typeof offHoursSchema>["block"] | null;
}

export const fetchOffHours = (signal?: AbortSignal): Promise<OffHours> =>
  withErrorHandling(
    () =>
      orMissing<OffHours>(async () => {
        const response = await get<{ data: unknown }>(ENDPOINTS.HIP3_OFF_HOURS, undefined, { signal, retryOnError: false });
        return offHoursSchema.parse(response.data);
      }, { block: null }),
    "fetching the stock volume outside New York's session"
  );

/** One day is added a day: a read every ten minutes is mostly a 304 (docs/DATA_BUDGET.md FR-297). */
export const OFF_HOURS_POLL_MS = 600_000;
export const useOffHours = () => useDataFetching<OffHours>({ fetchFn: fetchOffHours, refreshInterval: OFF_HOURS_POLL_MS, dependencies: [], maxRetries: 0 });
