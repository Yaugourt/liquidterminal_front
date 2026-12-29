import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { orMissing } from "@/services/api/optional-route";
import { blockSchema } from "@/services/perps/types";

/**
 * `GET /hip4/odds-moves` (API repo: `src/contracts/hip4/odds-moves.ts`): the open outcomes whose odds moved the most over
 * 24 hours and over 7 days, from the backend's own record of the mids, one point an hour. Odds are the mid price of an
 * outcome's first side, 0 to 1. With the record switched off the block is `unavailable`, reason `OFF`.
 */
export const HIP4_ODDS_REASON = { OFF: "HIP4_MID_HOURLY_OFF" } as const;

/** `values`: one per hour from `from` to `to` of its window, null where the hour has no quoted reading. */
const lineSchema = z.object({
  outcomeId: z.int(),
  marketKind: z.enum(["question", "outcome"]),
  marketId: z.int(),
  title: z.string(),
  name: z.nullable(z.string()),
  side: z.nullable(z.string()),
  first: z.number(),
  last: z.number(),
  values: z.array(z.nullable(z.number())),
});
export type Hip4OddsLine = z.infer<typeof lineSchema>;

/** `ready` false: the record is younger than the window, and no line is given. */
const windowSchema = z.object({ ready: z.boolean(), from: z.int(), to: z.int(), compared: z.int(), lines: z.array(lineSchema) });
export type Hip4OddsWindow = z.infer<typeof windowSchema>;

const dataSchema = z.object({ since: z.nullable(z.int()), windows: z.object({ "24h": windowSchema, "7d": windowSchema }) });
export type Hip4OddsData = z.infer<typeof dataSchema>;
export type Hip4OddsKey = keyof Hip4OddsData["windows"];

export const hip4OddsMovesSchema = z.object({ block: blockSchema(dataSchema) });
/** `block` is null with a back that has no such route: the panel is then not drawn. */
export type Hip4OddsMoves = { block: z.infer<typeof hip4OddsMovesSchema>["block"] | null };

export const fetchHip4OddsMoves = (signal?: AbortSignal): Promise<Hip4OddsMoves> =>
  orMissing<Hip4OddsMoves>(
    () =>
      withErrorHandling(async () => {
        const response = await get<{ data: unknown }>(ENDPOINTS.HIP4_ODDS_MOVES, undefined, { signal, retryOnError: false });
        return hip4OddsMovesSchema.parse(response.data);
      }, "fetching the HIP-4 odds that moved"),
    { block: null }
  );

/** One point an hour: a read every ten minutes is a 304 but for a few (docs/DATA_BUDGET.md FR-304). */
export const HIP4_ODDS_MOVES_POLL_MS = 600_000;
export const useHip4OddsMoves = () => useDataFetching<Hip4OddsMoves>({ fetchFn: fetchHip4OddsMoves, refreshInterval: HIP4_ODDS_MOVES_POLL_MS, dependencies: [], maxRetries: 0 });
