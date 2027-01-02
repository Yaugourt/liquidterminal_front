import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Amount, DatStatement } from "@/services/dat";

/* How each kind of figure of the DAT page is written, on the Screen and in the Report alike. */

const grouped = (n: number, decimals: number) => n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** The digits a figure really has: "38,523,858", "38.9M" when it is known to 0.1M, "1.85M" to 0.01M, "232,900" to the hundred. */
export function digitsText({ hype, roundedTo }: Amount): string {
  const size = Math.abs(hype);
  return roundedTo >= 10_000 && size >= 1e5 ? `${grouped(size / 1e6, Math.max(0, 6 - Math.round(Math.log10(roundedTo))))}M` : formatCount(size);
}
export const isAbout = ({ roundedTo }: Pick<Amount, "roundedTo">) => roundedTo > 1;
/** The same with its word: "about 38.9M". */
export const amountText = (amount: Amount) => `${isAbout(amount) ? "about " : ""}${digitsText(amount)}`;

/** "+0.4M", "-194,113"; the word "about" is added by the caller. */
export const signedDigits = (amount: Amount) => `${amount.hype > 0 ? "+" : amount.hype < 0 ? "-" : ""}${digitsText(amount)}`;

/** A share of the supply, an estimate: one decimal from 1 %, two under. */
export function shareText(fraction: number | null): string {
  if (fraction === null) return "";
  const percent = fraction * 100;
  return percent > 0 && percent < 0.01 ? "<0.01%" : `${grouped(percent, percent >= 1 ? 1 : 2)}%`;
}
export const usdText = (n: number | null) => formatUsdFigure(n);
export const supplyText = (n: number) => `${grouped(n / 1e6, 1)}M`;
export const priceText = (n: number) => `$${grouped(n, 2)}`;
/** The price the company writes, with the decimals it writes (at least one): "$56.35", "$40.0". */
export const costEachText = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}`;
/** In millions, as the documents write a total: "$2,190.7M". */
export const costTotalText = (n: number) => `$${grouped(n / 1e6, 1)}M`;

/** "29 Oct 2026". */
export const dayText = (day: string) => `${formatUtcDay(day)} ${day.slice(0, 4)}`;
/** "30 Sep to 29 Oct 2026", with both years when they differ. */
export const daySpanText = (from: string, to: string) => (from === to ? dayText(to) : `${from.slice(0, 4) === to.slice(0, 4) ? formatUtcDay(from) : dayText(from)} to ${dayText(to)}`);
export const daysText = (n: number) => `${formatCount(n)} d old`;

/** What a change is when it is not an amount. */
export function changeWords(change: DatStatement["change"]): string | null {
  if (change.kind === "first") return "first listed";
  if (change.kind === "sameDay") return "same day";
  return change.kind === "changed" && change.hype === 0 ? "same figure" : null;
}

/** HYPE on an axis: "40M", "200K", "0". */
export const axisHype = (n: number) => (Math.abs(n) >= 1e6 ? `${Number((n / 1e6).toFixed(1))}M` : Math.abs(n) >= 1000 ? `${Number((n / 1000).toFixed(1))}K` : String(n));
/** HYPE a day, signed. Two digits when the change itself is rounded, and the caller writes "about". */
export function paceText({ perDay, roundedTo }: { perDay: number; roundedTo: number }): string {
  const size = Math.abs(perDay);
  const shown = roundedTo > 1 && size > 0 ? Number(size.toPrecision(2)) : Math.round(size);
  return `${shown === 0 ? "" : perDay > 0 ? "+" : "-"}${roundedTo > 1 && shown >= 1000 ? axisHype(shown) : formatCount(shown)}`;
}
export const signedUsdText = (n: number) => formatUsdFigure(n, { signed: true });
