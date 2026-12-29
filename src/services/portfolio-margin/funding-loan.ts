import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { blockSchema } from "@/services/perps/types";

/**
 * `GET /portfolio-margin/funding-vs-loan` (API repo: `src/contracts/portfolio-margin/funding-loan.ts`): per UTC day, the
 * funding of a HYPE short and the USDC borrow rate, both as a yearly fraction on one dollar. The funding is a paid read of
 * the data source, so the service collects nothing until its switch is on: the block is then `unavailable`, reason `OFF`.
 */
export const FUNDING_LOAN_REASON = { OFF: "PM_FUNDING_LOAN_OFF", WAITING: "PM_FUNDING_LOAN_WAITING" } as const;

const daySchema = z.object({
  day: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)),
  /** Above 0 the short receives it, under 0 it pays. Null when too few hours of the day are read. */
  funding: z.nullable(z.number()),
  loan: z.nullable(z.number()),
  /** The day in progress: in no figure of `summary`. */
  running: z.boolean(),
});
export type FundingLoanDay = z.infer<typeof daySchema>;

const dataSchema = z.object({
  days: z.array(daySchema),
  /** Over the closed days that have both; `paid`: the funding was at least the loan. */
  summary: z.nullable(z.object({ days: z.int(), paid: z.int(), funding: z.number(), loan: z.number() })),
  daysMissing: z.int(),
});
export type FundingLoanData = z.infer<typeof dataSchema>;

export const fundingLoanSchema = z.object({ coin: z.string(), token: z.string(), block: blockSchema(dataSchema) });
export type FundingLoan = z.infer<typeof fundingLoanSchema>;

export const fetchFundingLoan = (signal?: AbortSignal): Promise<FundingLoan> =>
  withErrorHandling(async () => {
    const response = await get<{ data: unknown }>(ENDPOINTS.PM_FUNDING_LOAN, undefined, { signal, retryOnError: false });
    return fundingLoanSchema.parse(response.data);
  }, "fetching the HYPE funding and the USDC loan");

/** The funding is read every four hours: a read every ten minutes is mostly a 304 (docs/DATA_BUDGET.md FR-294). */
export const FUNDING_LOAN_POLL_MS = 600_000;
export const useFundingLoan = () => useDataFetching<FundingLoan>({ fetchFn: fetchFundingLoan, refreshInterval: FUNDING_LOAN_POLL_MS, dependencies: [], maxRetries: 0 });
