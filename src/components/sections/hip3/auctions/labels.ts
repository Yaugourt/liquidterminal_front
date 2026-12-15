import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3AuctionWindow } from "@/services/hip3";
import { CAUSE_TEXT } from "../dex/labels";
import { dateText } from "../shared/labels";

/** The floor of the deploy auction by the rule of the auction: 500 HYPE. The provider's own floor is 0 on every row and is never read. */
export const FLOOR_HYPE = 500;

/**
 * A HYPE amount as the tab writes it: a round amount without cents (`1,000`, `500`), any other with two decimals
 * (`672.76`, `544.46`). Always positive: a gas figure is a size, never signed and never in dollars.
 */
export const hypeFigure = (value: number): string => (Number.isInteger(value) ? formatCount(value) : value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/** The windows of the registrations by DEX and the failed causes: label of the switch, and the words of a sentence. */
export const AUCTION_WINDOWS: ReadonlyArray<{ value: Hip3AuctionWindow; label: string; words: string }> = [
  { value: "30d", label: "30 days", words: "the last 30 days" },
  { value: "90d", label: "90 days", words: "the last 90 days" },
  { value: "all", label: "All time", words: "all time" },
];
export const windowWords = (window: Hip3AuctionWindow) => AUCTION_WINDOWS.find((entry) => entry.value === window)?.words ?? window;

/** The group of failures, as a tag: the page's own plain word for each group the back names. */
const GROUP_TEXT: Readonly<Record<string, string>> = { auction: "Auction", deployer: "Deployer or DEX", stake: "Stake", account: "Account", name: "Market name", other: "Other" };
export const groupText = (group: string): string => GROUP_TEXT[group] ?? group.charAt(0).toUpperCase() + group.slice(1);

/** A cause as a plain phrase; a cause this version does not know is shown as the back spells it, without its underscores. */
export const causeText = (cause: string): string => (CAUSE_TEXT as Readonly<Record<string, string>>)[cause] ?? cause.replace(/_/g, " ");

/** The `since 25 Oct 2025` of a window that starts at a known instant, or nothing. */
export const sinceText = (startsAt: number | null): string => (startsAt === null ? "" : `since ${dateText(startsAt)}`);

/** The length of a slot as a figure of hours (`31`), for "one every 31 hours". */
export const slotHours = (durationS: number): string => String(Math.round((durationS / 3600) * 10) / 10);

/** The no-data reasons of the page, one place so a cell and a tip say the same thing. */
export const REASON = {
  winner: "The source gives no winner for this auction",
  market: "The source gives no market for this auction",
  noTaker: "Nobody took this auction",
  takenAfter: "This auction starts at the floor, so there is no fall to measure the wait from",
  price: "The price of the slot is not read",
} as const;
