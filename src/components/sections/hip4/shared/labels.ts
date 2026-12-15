import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { compactCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { HIP4_REASON, type Hip4Category, type Hip4CloseKey, type Hip4DeployerRow } from "@/services/hip4";

/** The page's own plain word for each category the back names. A category this version does not know reads "Other". */
const CATEGORY_TEXT: Readonly<Record<Hip4Category, string>> = { sports: "Sports", price: "Price", economy: "Economy", recurring: "Recurring", other: "Other" };
export const categoryText = (category: Hip4Category): string => CATEGORY_TEXT[category] ?? "Other";

/**
 * The key of the market's description a closing time was read from, in words. For a match `scheduledStart` is the start of
 * the match, not the end of trading: the tip says so, and so does the FAQ.
 */
const CLOSE_KEY_TEXT: Readonly<Record<Hip4CloseKey, string>> = {
  time: "time",
  scheduledStart: "scheduled start (for a match, its start)",
  scheduledDecision: "scheduled decision",
  expiry: "expiry",
  decisionDeadline: "decision deadline",
};
export const closeKeyText = (key: Hip4CloseKey): string => CLOSE_KEY_TEXT[key] ?? key;

/** Contracts as the page writes them: a count, compact (`12.96M`). Contracts are never dollars. */
export const contractsText = (value: number): string => compactCount(value);

/** Collateral in USDC, compact (`$1.20M`): the figure is our own method's and the legend says so. */
export const collateralText = (value: number): string => formatUsdFigure(value);

/** The `7 Dec 18:50` of an instant; the header of the column says UTC. The year is added when it is not the year of the read (`1 Jan 2027 00:00`). */
export function closesText(ms: number, readAt: number | null): string {
  const year = new Date(ms).getUTCFullYear();
  const same = readAt === null || new Date(readAt).getUTCFullYear() === year;
  return `${formatUtcDay(ms)}${same ? "" : ` ${year}`} ${formatUtcClock(ms)}`;
}

/**
 * The time from the read to a closing time, as a short span (`3 min`, `9h 26m`, `4 d`). Counted at the read, never against
 * the visitor's clock, so it does not move between two reads.
 */
export function untilText(closesAt: number, readAt: number): string {
  const minutes = Math.max(0, Math.round((closesAt - readAt) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${String(minutes % 60).padStart(2, "0")}m`;
  return `${Math.floor(hours / 24)} d`;
}

/** What a deployer name stands for, when the page needs to say it: the protocol's own markets, or a name the registry does not list. */
export function deployerNote(row: Pick<Hip4DeployerRow, "deployer" | "inRegistry">): string | null {
  if (row.deployer === "protocol") return "The protocol's own recurring markets";
  return row.inRegistry ? null : "Not listed in the registry";
}

/** The fee scale of a deployer as one figure or a range (`1`, `0.5 to 2`); null when none of its open outcomes carries one. */
export function feeScaleText(scale: NonNullable<Hip4DeployerRow["feeScale"]>): string | null {
  if (scale.min === null || scale.max === null) return null;
  return scale.min === scale.max ? String(scale.min) : `${scale.min} to ${scale.max}`;
}

/** The reasons of the page's no-data marks, one place so a cell and a tip say the same thing. */
export const REASON = {
  contracts: "The contracts are not read: the service has no copy of the 24 hour volumes",
  collateral: "The collateral is not read: the service has no copy of the tokens in circulation",
  closes: "No key of the market's description gives a closing time",
  feeScale: "No open outcome of this deployer carries a fee scale",
  share: "The share is not computed: the contracts are not read",
} as const;

/** The no-data reason of a contracts or collateral figure, by the reasons the block carries. */
export function missingContexts(reasons: readonly string[]): string {
  if (reasons.includes(HIP4_REASON.contextsStale)) return "The 24 hour volumes and the tokens in circulation are more than 3 minutes old";
  if (reasons.includes(HIP4_REASON.contextsPartial)) return "The service has no 24 hour volume for this market";
  return REASON.contracts;
}

/** True when the titles of the block are the numbers of the markets, because the template registry has no copy yet. */
export const titlesAreNumbers = (reasons: readonly string[]): boolean => reasons.includes(HIP4_REASON.templatesNoCopy);
