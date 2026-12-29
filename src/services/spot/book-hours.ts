import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { orMissing } from "@/services/api/optional-route";
import { blockSchema } from "@/services/perps/types";
import { spotPairShape } from "./types";

/**
 * `GET /spot/book-hours` (API repo: `src/contracts/spot/book-hours.ts`): what a market order cost on the most traded pairs
 * at each UTC hour of the day, from the backend's own record of the books, one row an hour. Costs are basis points of the
 * mid price, the mean of the buy and of the sell. With the record switched off the block is `unavailable`, reason `OFF`.
 */
export const SPOT_BOOK_HOURS_REASON = { OFF: "SPOT_BOOK_HOURLY_OFF" } as const;

const hourSchema = z.object({ hour: z.int(), bp: z.nullable(z.number()), q1: z.nullable(z.number()), q3: z.nullable(z.number()) });
export type SpotBookHour = z.infer<typeof hourSchema>;

/** `clear`: the gap between the cheapest and the dearest hour is more than the usual spread between days (`neededBp`). */
const verdictSchema = z.object({
  clear: z.boolean(),
  cheapestHours: z.array(z.int()),
  cheapestBp: z.number(),
  dearestHours: z.array(z.int()),
  dearestBp: z.number(),
  gapBp: z.number(),
  spreadBp: z.number(),
  neededBp: z.number(),
});
export type SpotBookVerdict = z.infer<typeof verdictSchema>;

/** `days`: full closed UTC days. `hours` is empty under `rules.minDays` of them; `verdict` is null unless every hour has a point. */
const pairSchema = z.object({
  ...spotPairShape,
  since: z.nullable(z.int()),
  days: z.int(),
  leftOut: z.int(),
  hours: z.array(hourSchema),
  verdict: z.nullable(verdictSchema),
});
export type SpotBookHoursPair = z.infer<typeof pairSchema>;

const dataSchema = z.object({ rules: z.object({ orderUsd: z.number(), minDays: z.int(), minHoursADay: z.int() }), pairs: z.array(pairSchema) });
export type SpotBookHoursData = z.infer<typeof dataSchema>;

export const spotBookHoursSchema = z.object({ block: blockSchema(dataSchema) });
/** `block` is null with a back that has no such route: the panel is then not drawn. */
export type SpotBookHours = { block: z.infer<typeof spotBookHoursSchema>["block"] | null };

export const fetchSpotBookHours = (signal?: AbortSignal): Promise<SpotBookHours> =>
  orMissing<SpotBookHours>(
    () =>
      withErrorHandling(async () => {
        const response = await get<{ data: unknown }>(ENDPOINTS.SPOT_BOOK_HOURS, undefined, { signal, retryOnError: false });
        return spotBookHoursSchema.parse(response.data);
      }, "fetching the cost of an order by hour"),
    { block: null }
  );

/** The record moves once an hour: a read every ten minutes is a 304 but for one (docs/DATA_BUDGET.md FR-303). */
export const SPOT_BOOK_HOURS_POLL_MS = 600_000;
export const useSpotBookHours = () => useDataFetching<SpotBookHours>({ fetchFn: fetchSpotBookHours, refreshInterval: SPOT_BOOK_HOURS_POLL_MS, dependencies: [], maxRetries: 0 });
