import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { failureOf, withErrorHandling } from "@/services/api/error-handler";
import { blockSchema } from "@/services/perps/types";

/**
 * `GET /hip4/calibration` (API repo: `src/contracts/hip4/calibration.ts`): the settled outcomes grouped by the odds of
 * Yes one hour before the close, against how often Yes came true. The odds are a paid read of the data source, so the
 * service collects nothing until its switch is on: the block is then `unavailable`, reason `OFF`.
 */
export const HIP4_CALIBRATION_REASON = { OFF: "HIP4_CALIBRATION_OFF", WAITING: "HIP4_CALIBRATION_WAITING", UNREADABLE: "HIP4_CALIBRATION_UNREADABLE" } as const;

const bucketSchema = z.object({ from: z.number(), to: z.number(), questions: z.int(), cameTrue: z.int(), meanOdds: z.nullable(z.number()) });
export type CalibrationBucket = z.infer<typeof bucketSchema>;

const dataSchema = z.object({
  markMs: z.int(),
  lookbackMs: z.int(),
  minPerPoint: z.int(),
  questions: z.int(),
  buckets: z.array(bucketSchema),
  closes: z.nullable(z.object({ from: z.int(), to: z.int() })),
  left: z.object({ noTrade: z.int(), unread: z.int(), fraction: z.int(), noClosingTime: z.int(), settledBefore: z.int() }),
  pending: z.int(),
});
export type CalibrationData = z.infer<typeof dataSchema>;

export const calibrationSchema = z.object({ block: blockSchema(dataSchema) });
export type Calibration = z.infer<typeof calibrationSchema>;

/** `route: false`: a backend that has no such route yet. The panel is then not drawn. */
export type CalibrationRead = (Calibration & { route: true }) | { route: false };

export const fetchCalibration = (signal?: AbortSignal): Promise<CalibrationRead> =>
  withErrorHandling(async (): Promise<CalibrationRead> => {
    try {
      const response = await get<{ data: unknown }>(ENDPOINTS.HIP4_CALIBRATION, undefined, { signal, retryOnError: false });
      return { ...calibrationSchema.parse(response.data), route: true };
    } catch (error) {
      if (failureOf(error).status === 404) return { route: false };
      throw error;
    }
  }, "fetching the HIP-4 odds against the results");

/** The odds are read as markets settle: a read every ten minutes is mostly a 304 (docs/DATA_BUDGET.md FR-300). */
export const CALIBRATION_POLL_MS = 600_000;
export const useCalibration = () => useDataFetching<CalibrationRead>({ fetchFn: fetchCalibration, refreshInterval: CALIBRATION_POLL_MS, dependencies: [], maxRetries: 0 });
