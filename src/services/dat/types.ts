/**
 * The front's copy of the contract of `GET /dat/overview` (API repo: `src/contracts/dat/overview.ts`): what public companies
 * state, in dated documents, that they hold in HYPE.
 *
 * Units: HYPE for amounts, dollars (`...Usd`), fractions for shares, epoch ms for `readAt`, `YYYY-MM-DD` for days. A figure that
 * cannot be known is null, never 0. `roundedTo` says how finely a figure is known (1: to the unit): above 1 it is written
 * rounded and marked "about" (`amountText`), never to the unit.
 */
import * as z from "@/lib/zod-mini";

const num = z.number();
const nullableNumber = z.nullable(num);
const count = z.int();
const text = z.string();
const nullableText = z.nullable(text);
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));

const amount = z.object({ hype: num, roundedTo: count });
export type Amount = z.infer<typeof amount>;

/** Said by the API when the spot copy is missing: no price, no supply. */
export const MARKET_NO_DATA = "DAT_MARKET_NO_DATA";

const change = z.union([
  /** `first`: nothing before it in the table. `sameDay`: another document gives the figure kept for that day. */
  z.object({ kind: z.enum(["first", "sameDay"]) }),
  z.object({ kind: z.literal("changed"), hype: num, roundedTo: count, since: day }),
]);

const statement = z.object({
  id: text,
  companyId: text,
  /** The statement kept for its company. */
  latest: z.boolean(),
  asOf: day,
  /** `elsewhere`: the day is in the document, not beside the figure. `release`: it is the day of the release. */
  asOfFrom: z.enum(["stated", "elsewhere", "release"]),
  ageDays: count,
  publishedOn: day,
  hype: num,
  roundedTo: count,
  precision: z.enum(["exact", "rounded", "approximate"]),
  withLiquidStaking: z.boolean(),
  /** The sentence or the table line that carries the figure. */
  sentence: text,
  sentenceIs: z.enum(["sentence", "tableLine"]),
  place: text,
  document: z.object({ form: text, title: text, url: z.string().check(z.regex(/^https:\/\/www\.sec\.gov\//)) }),
  /** Only what the same document publishes. */
  cost: z.nullable(z.object({ perHypeUsd: nullableNumber, totalUsd: nullableNumber })),
  heldAs: nullableText,
  note: nullableText,
  change,
});
export type DatStatement = z.infer<typeof statement>;

const company = z.object({ id: text, name: text, ticker: text, latestId: text, shareOfCirculating: nullableNumber, shareOfTotal: nullableNumber, valueUsd: nullableNumber });
export type DatCompany = z.infer<typeof company>;

/** The daily closes of HYPE/USDC, one a full UTC day, from the first day a statement is given for. */
const closes = z.object({
  status: z.enum(["ok", "stale", "unavailable"]),
  readAt: z.nullable(count),
  reasons: z.array(text),
  data: z.nullable(z.object({ days: z.array(day), usd: z.array(num) }).check(z.refine(({ days, usd }) => days.length === usd.length, { message: "one close per day" }))),
});
export type DatCloses = z.infer<typeof closes>;

export const datOverviewSchema = z.object({
  checkedOn: day,
  oldAfterDays: count,
  market: z.object({
    status: z.enum(["ok", "stale", "unavailable"]),
    readAt: z.nullable(count),
    reasons: z.array(text),
    data: z.nullable(z.object({ priceUsd: num, circulating: num, total: num })),
  }),
  /** Absent from an answer of before the closes were served: the page then says they were not read. */
  closes: z.optional(closes),
  sum: z.object({
    hype: num,
    roundedTo: count,
    companies: count,
    from: day,
    fromAgeDays: count,
    to: day,
    toAgeDays: count,
    withLiquidStaking: amount,
    notExact: amount,
    shareOfCirculating: nullableNumber,
    shareOfTotal: nullableNumber,
    valueUsd: nullableNumber,
  }),
  companies: z.array(company),
  statements: z.array(statement),
});
export type DatOverview = z.infer<typeof datOverviewSchema>;
