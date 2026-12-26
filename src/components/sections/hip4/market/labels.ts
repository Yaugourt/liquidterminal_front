import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import {
  HIP4_MARKET_REASON,
  type Hip4CloseKey,
  type Hip4MarketDeadline,
  type Hip4MarketHead,
  type Hip4MarketState,
  type Hip4SettledRow,
  type Hip4SidePrice,
} from "@/services/hip4";

/** The words of the page of one market: its states, its dates and the reasons of its dashes. */

export const STATE_TEXT: Readonly<Record<Hip4MarketState, string>> = { live: "Live", awaiting: "Closed, result not read", settled: "Settled" };

/** `27 Jan 2027`. The year is always written on this page: a market can close many months from now. */
export const fullDay = (at: number): string => `${formatUtcDay(at)} ${new Date(at).getUTCFullYear()}`;
/** `27 Jan 2027 19:00 UTC`. */
export const fullDate = (at: number): string => `${fullDay(at)} ${formatUtcClock(at)} UTC`;

/** The time left to a closing time: `37 d 9 h`, `9 h 26 min`, `3 min`, `<1 min`. */
export function countdownText(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "<1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ${String(minutes % 60).padStart(2, "0")} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}

/** The key a closing time was read from, short enough for a ribbon line; the legend says what a match's start is. */
const CLOSE_KEY_SHORT: Readonly<Record<Hip4CloseKey, string>> = { time: "time", scheduledStart: "scheduled start", scheduledDecision: "scheduled decision", expiry: "expiry", decisionDeadline: "decision deadline" };
export const closeKeyShort = (key: Hip4CloseKey): string => CLOSE_KEY_SHORT[key] ?? "closing time";

const DEADLINE_TEXT: Readonly<Record<Hip4MarketDeadline["key"], string>> = { resolutionDeadline: "limit to settle", decisionDeadline: "limit to decide" };
export const deadlineKeyText = (key: Hip4MarketDeadline["key"]): string => DEADLINE_TEXT[key] ?? "limit";

/** A key of a market's description in words: `priceThresholds` reads "Price thresholds". */
export function keyWords(key: string): string {
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The title of a market, verbatim, or its number when no source gives one. */
export const marketTitle = (head: Pick<Hip4MarketHead, "title" | "kind" | "id">): string => head.title ?? marketNumber(head);

/** `Question 816`, `Outcome 71505`. */
export const marketNumber = ({ kind, id }: Pick<Hip4MarketHead, "kind" | "id">): string => `${kind === "question" ? "Question" : "Outcome"} ${id}`;

/** Why a side has no price, in full and in two words. */
export function sideWhy(price: Pick<Hip4SidePrice, "reason">): { reason: string; words: string } {
  switch (price.reason) {
    case HIP4_MARKET_REASON.noTradeSeen:
      return { reason: "Liquid Terminal's feed has received no trade on this outcome yet", words: "no price yet" };
    case HIP4_MARKET_REASON.fillsFeedOff:
      return { reason: "The trades are not read, so there is no last price", words: "trades not read" };
    case HIP4_MARKET_REASON.marketClosed:
      return { reason: "The closing time has passed: a price after it is not shown", words: "after closing" };
    case HIP4_MARKET_REASON.outcomeSettled:
      return { reason: "This outcome has settled: it has a result, not a price", words: "settled" };
    default:
      return { reason: "No last price in this answer", words: "not read" };
  }
}

/** Why none of the outcomes or sides of a market has a last price, in one sentence. */
export function noPriceLine(reason: string | null): string {
  if (reason === HIP4_MARKET_REASON.fillsFeedOff) return "Last prices are not shown: the trades are not read.";
  return "No last price yet: our feed has received no trade on this market.";
}

export const WHY = {
  contracts: { reason: "The contracts are not read: the 24 hour volumes are missing", words: "not read" },
  collateral: { reason: "The collateral is not read: the tokens in circulation are missing", words: "not read" },
  closes: { reason: "The market's description gives no closing time", words: "no date" },
  share: { reason: "The share is not computed: the contracts are not read, or none was traded", words: "no share" },
  sumBooks: { reason: "A sum of prices needs the order book of every outcome at one time: the books are not read, and last trades made at different times do not add up", words: "no books" },
  sumClosed: { reason: "The closing time has passed: there is no sum of prices", words: "after closing" },
  settlementPrice: { reason: "The source gives no settlement price with this result", words: "no detail" },
  delayDetected: { reason: "No delay: the instant of this result was only detected", words: "detected" },
  delayNoClose: { reason: "No delay: no closing time is known for this market", words: "no close" },
  delayEarly: { reason: "No delay: it settled before its closing time", words: "early" },
  result: { reason: "No result of this market is read", words: "not read" },
  feeScale: { reason: "The market writes no fee scale", words: "not written" },
  deadline: { reason: "The rules give no limit to settle or decide", words: "none given" },
  taker: { reason: "The source does not say which side took the trade", words: "not said" },
} as const;

/** The result of one outcome: `Yes`, `No`, or the part of 1 USDC its first side pays. */
export const resultWord = ({ kind, fraction }: Hip4SettledRow["result"]): string =>
  kind === "yes" ? "Yes" : kind === "no" ? "No" : fraction.toLocaleString("en-US", { maximumFractionDigits: 6 });

/** The USDC a contract of a side pays at settlement. */
export const payoutText = (fraction: number): string => fraction.toLocaleString("en-US", { maximumFractionDigits: 6 });

/** What a settled market no longer has, in words. A figure this version does not know is left out of the line. */
export const GONE_TEXT: Readonly<Record<string, string>> = {
  rules: "rules",
  sideNames: "side names",
  deadline: "deadline",
  feeScale: "fee scale",
  book: "order book",
  contracts24h: "24 hour contracts",
  collateral: "collateral",
  rank: "ranks",
  lifeTrades: "trades over its life",
  lifeNotional: "notional over its life",
  lifeUsers: "users over its life",
};

/** `a, b and c`. */
export const listText = (items: readonly string[]): string => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

/** `3 outcomes`, `1 outcome`. */
export const outcomesText = (count: number): string => `${formatCount(count)} ${count === 1 ? "outcome" : "outcomes"}`;
