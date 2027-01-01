/**
 * The front's copy of the contract of `GET /priority-fees/overview` (API repo: `src/contracts/priorityFees/overview.ts`).
 * One block per panel, the block envelope of the Perpetuals Overview. Two mechanisms are kept apart and never added:
 * the order priority (HYPE paid on fills) and the gossip priority (auctions won by node IPs). Amounts are HYPE; the
 * dollar figures are estimates the page writes from `hypeUsd` or `closeUsd`. Times are epoch ms, days `YYYY-MM-DD` UTC.
 */
import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

export type { Block };

/** The reason of the two blocks of payers while their ranking, a paid read, is switched off on the service (off by default). A known state, not a failure. */
export const PAYERS_OFF_REASON = "PF_PAYERS_OFF";

const count = z.int();
const time = z.int();
const nullableNumber = z.nullable(z.number());
/**
 * The IP of a node, masked by the API: `192.0.2.x`, `2001:db8:0:1:x`, or `hidden` for a name that is not an IP. The pattern refuses
 * a whole address. Two winners can share one: `winnerKey` tells them apart, and says nothing of the address.
 */
const maskedIp = z.string().check(z.regex(/^(?:hidden|[0-9a-f.:]+[.:]x)$/));
const winnerKey = z.string().check(z.regex(/^[0-9a-f]{16}$/));
const windowKey = z.enum(["24h", "7d"]);

export const pfWindowSchema = z.object({
  window: windowKey,
  from: time,
  to: time,
  hype: z.number(),
  fills: count,
  payers: count,
  meanPerFill: nullableNumber,
  largestFill: nullableNumber,
  allFills: z.nullable(count),
  allTraders: z.nullable(count),
  hypeUsd: nullableNumber,
});
export type PfWindow = z.infer<typeof pfWindowSchema>;

export const pfSliceSchema = z.object({ start: time, end: time, hype: z.number(), fills: count });
export type PfSlice = z.infer<typeof pfSliceSchema>;

export const pfHourlySchema = z.object({ slices: z.array(pfSliceSchema), expected: count, answered: count, hypeUsd: nullableNumber });
export type PfHourly = z.infer<typeof pfHourlySchema>;

/** The counts of a day: null when it was read without them, absent from an answer of before they were served. Neither is a zero. */
const dayCount = z.optional(z.nullable(count));
export const pfDaySchema = z.object({
  day: z.string(),
  hype: z.number(),
  partial: z.boolean(),
  closeUsd: nullableNumber,
  btcRange: nullableNumber,
  /** Fills of the day that paid an order priority fee, and every fill of the venue that day. */
  fills: dayCount,
  allFills: dayCount,
  /** Addresses that paid at least one. */
  payers: dayCount,
});
export type PfDay = z.infer<typeof pfDaySchema>;

export const pfDailySchema = z.object({ days: z.array(pfDaySchema) });
export type PfDaily = z.infer<typeof pfDailySchema>;

export const pfPayerSchema = z.object({ address: z.string(), hype: z.number(), fills: count });
export type PfPayer = z.infer<typeof pfPayerSchema>;

export const pfPayersSchema = z.object({ window: windowKey, rows: z.array(pfPayerSchema), limit: count });
export type PfPayers = z.infer<typeof pfPayersSchema>;

export const pfFillSchema = z.object({
  time,
  coin: z.string(),
  side: z.enum(["B", "A"]),
  dir: z.nullable(z.string()),
  px: z.number(),
  sz: z.number(),
  notional: z.number(),
  hype: z.number(),
  liquidation: z.boolean(),
  user: z.string(),
  hash: z.nullable(z.string()),
});
export type PfFill = z.infer<typeof pfFillSchema>;

export const pfFillsSchema = z.object({ rows: z.array(pfFillSchema), hypeUsd: nullableNumber });
export type PfFills = z.infer<typeof pfFillsSchema>;

export const pfGossipSlotSchema = z.object({
  slot: count,
  start: time,
  durationSeconds: count,
  startPrice: z.number(),
  price: z.number(),
  previousWinner: z.nullable(maskedIp),
  previousWinnerKey: z.nullable(winnerKey),
});
export type PfGossipSlot = z.infer<typeof pfGossipSlotSchema>;

export const pfGossipLiveSchema = z.object({ slots: z.array(pfGossipSlotSchema), floor: z.number() });
export type PfGossipLive = z.infer<typeof pfGossipLiveSchema>;

export const pfCycleSchema = z.object({ slot: count, start: time, price: nullableNumber, winner: z.nullable(maskedIp), winnerKey: z.nullable(winnerKey) });
export type PfCycle = z.infer<typeof pfCycleSchema>;

export const pfWinnerSchema = z.object({ key: winnerKey, ip: maskedIp, won: count, priced: count, burned: z.number(), lastWin: time });
export type PfWinner = z.infer<typeof pfWinnerSchema>;

/**
 * How the price of an auction is known: `stored` by the source, or a tenth of the start of the `next` auction of its slot
 * (each auction resets to 10 times the previous winning price). Or why it is not: `unsold`, `waiting` for the next one, `unread`.
 */
export const pfCostKnownSchema = z.enum(["stored", "next", "unsold", "waiting", "unread"]);
export type PfCostKnown = z.infer<typeof pfCostKnownSchema>;

/** Every auction over in the window by slot, oldest first, in columns. */
export const pfGossipCostsSchema = z.object({
  floor: z.number(),
  slots: z.array(z.object({ slot: count, starts: z.array(time), prices: z.array(nullableNumber), known: z.array(pfCostKnownSchema) })),
});
export type PfGossipCosts = z.infer<typeof pfGossipCostsSchema>;

export const pfGossipCyclesSchema = z.object({
  from: time,
  to: time,
  auctions: count,
  priced: count,
  unpriced: count,
  burned: z.number(),
  byDay: z.array(z.object({ day: z.string(), burned: z.number(), auctions: count, unpriced: count })),
  bySlot: z.array(z.object({ slot: count, auctions: count, unpriced: count, burned: z.number() })),
  recent: z.array(pfCycleSchema),
  winners: z.array(pfWinnerSchema),
  /** Absent from a back older than 2026-12-29. */
  costs: z.optional(pfGossipCostsSchema),
});
export type PfGossipCycles = z.infer<typeof pfGossipCyclesSchema>;

export const PRIORITY_FEES_BLOCK_SCHEMAS = {
  window24h: blockSchema(pfWindowSchema),
  window7d: blockSchema(pfWindowSchema),
  hourly: blockSchema(pfHourlySchema),
  daily: blockSchema(pfDailySchema),
  payers24h: blockSchema(pfPayersSchema),
  payers7d: blockSchema(pfPayersSchema),
  fills: blockSchema(pfFillsSchema),
  gossipLive: blockSchema(pfGossipLiveSchema),
  gossipCycles: blockSchema(pfGossipCyclesSchema),
} as const;

/** The answer is an object of blocks: anything else is not this contract. */
export const priorityFeesEnvelopeSchema = z.object({});

/** What `parsePriorityFeesOverview` hands the page. */
export interface PriorityFeesOverview {
  window24h: Block<PfWindow>;
  window7d: Block<PfWindow>;
  hourly: Block<PfHourly>;
  daily: Block<PfDaily>;
  payers24h: Block<PfPayers>;
  payers7d: Block<PfPayers>;
  fills: Block<PfFills>;
  gossipLive: Block<PfGossipLive>;
  gossipCycles: Block<PfGossipCycles>;
}
