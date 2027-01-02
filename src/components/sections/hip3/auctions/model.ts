import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import { HIP3_AUCTIONS_UNAVAILABLE, HIP3_DISABLED, type Block, type Hip3Auction, type Hip3AuctionHistory, type Hip3AuctionHistoryRow, type Hip3AuctionHistorySize, type Hip3Auctions } from "@/services/hip3";
import { instantText } from "../shared/labels";
import { FLOOR_HYPE, hypeFigure } from "./labels";

/**
 * The pure model of the HIP-3 Auctions tab: what the panels and the Report take from the answer, with no React in it.
 * A figure that was not read is `null`, never 0.
 */

const blocksOf = (data: Hip3Auctions): ReadonlyArray<Block<unknown>> => [data.ribbon, data.current, data.history, data.byDex, data.causes];

const readTimes = (data: Hip3Auctions) => blocksOf(data).flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));

/** The newest read time among the blocks that have figures: what the top bar shows, so it is never older than a panel. */
export function newestReadAt(data: Hip3Auctions): number | null {
  const times = readTimes(data);
  return times.length === 0 ? null : Math.max(...times);
}

/** The oldest read time among the blocks that have figures: a sheet is as old as its oldest figure. */
export function oldestReadAt(data: Hip3Auctions): number | null {
  const times = readTimes(data);
  return times.length === 0 ? null : Math.min(...times);
}

/** True when the whole tab cannot be read: every block is unavailable for the same reason of a 503 (no copy at all, the section switched off). */
export function tabUnavailable(data: Hip3Auctions): { disabled: boolean } | null {
  const all = blocksOf(data);
  if (!all.every((block) => block.status === "unavailable")) return null;
  const reasons = all.flatMap((block) => block.reasons);
  if (reasons.includes(HIP3_DISABLED)) return { disabled: true };
  return reasons.includes(HIP3_AUCTIONS_UNAVAILABLE) ? { disabled: false } : null;
}

/* ------------------------------------------------------------------ */
/* The slot in progress                                                */
/* ------------------------------------------------------------------ */

/** What the head of the tab may say about the slot in progress: the price and the time left only while the slot is open. */
export interface NowView {
  status: Hip3Auction["status"] | null;
  /** The price at the read: shown only for an open slot; Hyperliquid's own price when the rule was off (`gapHype` says by how much). */
  price: number | null;
  timeLeftS: number | null;
  /** How far the rule was from Hyperliquid's price (positive), when it was off. */
  gapHype: number | null;
  /** The ONE worded line a slot that is not plainly open says (never a price), or null. */
  line: string | null;
}

/**
 * The slot in progress as the page may show it. An `ended_unknown` slot, or a partial one that is not about the price,
 * shows one worded line and no price; with `HIP3_AUCTION_FORMULA_GAP` the price shown is Hyperliquid's own and one line
 * says the rule was off.
 */
export function nowView(current: Block<Hip3Auction>): NowView {
  const auction = current.data;
  if (auction === null) return { status: null, price: null, timeLeftS: null, gapHype: null, line: null };
  const gap = current.reasons.includes("HIP3_AUCTION_FORMULA_GAP") && auction.formulaGapHype !== null ? Math.abs(auction.formulaGapHype) : null;
  if (auction.status === "open") {
    return {
      status: "open",
      price: auction.priceAtReadHype,
      timeLeftS: auction.timeLeftAtReadS,
      gapHype: gap,
      line: gap !== null ? `The auction rule was off by ${hypeFigure(Math.round(gap * 100) / 100)} HYPE at the read, so the price is Hyperliquid's own.` : null,
    };
  }
  if (auction.status === "ended_unknown") {
    const ended = `ended at ${formatUtcClock(auction.slot.endsAt)} UTC`;
    const line = current.reasons.includes("HIP3_AUCTION_STATE_ENDED")
      ? `Hyperliquid reports the slot as over (${ended}). What became of it is not read yet.`
      : current.reasons.includes("HIP3_AUCTION_SLOT_ENDED_UNREAD")
        ? `The slot ${ended} and the next one is not read yet.`
        : `The slot ${ended}. What became of it is not read yet.`;
    return { status: "ended_unknown", price: null, timeLeftS: null, gapHype: null, line };
  }
  return { status: auction.status, price: null, timeLeftS: null, gapHype: null, line: null };
}

/* ------------------------------------------------------------------ */
/* The past slots                                                      */
/* ------------------------------------------------------------------ */

/** The slots the chart draws: the 20 newest past slots, and the one in progress. */
export const CHART_SLOTS = 20;

/** One slot of the chart, drawn from its start. */
export interface ChartSlot {
  key: string;
  startsAt: number;
  endsAt: number;
  startPrice: number;
  /** `open` for the slot in progress, whose point is the price at the read. */
  status: "open" | "closed" | "expired";
  /** The price it cleared at (closed), or the price at the read (open); null for an expired slot. */
  price: number | null;
  /** Seconds from the start to the point on the line: worked out from the price; null when the slot starts at the floor or no point is drawn. */
  fallS: number | null;
  /** A slot that starts at the floor does not fall: drawn flat. */
  flat: boolean;
  row: Hip3AuctionHistoryRow | null;
}

/** The slots of the chart in time order: the newest past slots, then the one in progress when it is open and its price is read. */
export function chartSlots(history: Hip3AuctionHistory, current: Hip3Auction | null, readAt: number | null): ChartSlot[] {
  const past = history.rows
    .slice(0, CHART_SLOTS)
    .map<ChartSlot>((row) => ({
      key: String(row.startedAt),
      startsAt: row.startedAt,
      endsAt: row.endedAt,
      startPrice: row.startPriceHype,
      status: row.status,
      price: row.clearedPriceHype,
      fallS: row.status === "closed" ? row.takenAfterS : null,
      flat: row.status === "closed" && row.takenAfterS === null,
      row,
    }))
    .reverse();
  if (current !== null && current.status === "open" && current.priceAtReadHype !== null && readAt !== null) {
    const { startsAt, endsAt, startGasHype } = current.slot;
    past.push({ key: String(startsAt), startsAt, endsAt, startPrice: startGasHype, status: "open", price: current.priceAtReadHype, fallS: Math.max(0, Math.round((readAt - startsAt) / 1000)), flat: false, row: null });
  }
  return past;
}

/** What a history that cannot be shown says: one line for the chart and the table together. */
export interface HistoryWords {
  title: string;
  text: string;
  retry: boolean;
}

/** The line that stands in for the chart and the table when the history has no rows to show; null when there are rows. */
export function historyWords(block: Block<Hip3AuctionHistory>): HistoryWords | null {
  if (block.data !== null && block.data.rows.length > 0) return null;
  const reasons = block.reasons;
  if (reasons.includes("HIP3_AUCTION_HISTORY_OFF")) return { title: "Past auctions are switched off", text: "The service does not keep the past auctions, so the chart and the table of past auctions are not shown.", retry: false };
  if (reasons.includes("HIP3_AUCTION_HISTORY_NO_COPY")) return { title: "Past auctions are not read yet", text: "The service has no copy of them yet. It is read again by itself.", retry: false };
  if (block.data !== null) return { title: "No past auction", text: "The history the service read holds no auction yet.", retry: false };
  return { title: "Past auctions could not be read", text: "The history did not come back.", retry: true };
}

/** The next size of the history to ask for when the visitor wants more, or null when there is nothing more to ask: the slots held fill what was asked, and 100 is the most. */
export function moreSize(held: number, asked: Hip3AuctionHistorySize): Hip3AuctionHistorySize | null {
  if (held < asked) return null;
  return asked === 20 ? 50 : asked === 50 ? 100 : null;
}

/** The moment a slot ended, as the table writes it (`6 Dec, 06:00 UTC`). */
export const endedText = (row: Hip3AuctionHistoryRow) => instantText(row.endedAt);

/** True when no row has a value for a column: the column is folded away instead of drawing a dash on every row. */
export const columnEmpty = <T,>(rows: readonly T[], value: (row: T) => unknown): boolean => rows.length > 0 && rows.every((row) => value(row) == null);

/** The part of the slot (0 to 1) the price has fallen through at a point: used to draw the ribbon's bar. */
export const fallShare = (price: number, start: number): number => (start > FLOOR_HYPE ? Math.min(1, Math.max(0, (start - price) / (start - FLOOR_HYPE))) : 0);
