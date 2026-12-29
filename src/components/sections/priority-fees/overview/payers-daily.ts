import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { PAYERS_DAILY_REASON, type PayersDaily } from "@/services/priority-fees/payers-daily";
import { shareText } from "./model";

/* The payers day by day, pure: apart from `model.ts`, whose contract check loads no service. */

/** A chart of the payers is drawn from this many days kept: under it, the days are said in a line. */
export const PAYERS_ENOUGH_DAYS = 7;
/** The days before a day its payers are compared with. */
export const PAYERS_WINDOW = 30;
/** A median of counts can fall between two: "6.5". */
export const freshText = (median: number) => String(Number(median.toFixed(1)));

/** What is said in place of the chart: nothing collected yet, or too few days for a line. Null when there is a chart to draw, or the read itself failed. */
export function payersDailyLine(answer: PayersDaily | null): string | null {
  if (!answer) return null;
  const { block, collecting } = answer;
  if (block.data === null) {
    if (block.reasons.includes(PAYERS_DAILY_REASON.OFF)) return "Not collected yet. It will show how much the ten largest payers pay each day, and how many payers are new.";
    return block.reasons.includes(PAYERS_DAILY_REASON.WAITING) ? "The first day is not kept yet: one is added after each midnight UTC." : null;
  }
  const { days, summary } = block.data;
  if (summary.days >= PAYERS_ENOUGH_DAYS) return null;
  const last = [...days].reverse().find((day) => day.topTen !== null);
  const kept = `${summary.days} ${summary.days === 1 ? "day" : "days"} kept${last ? `, the last one ${formatUtcDay(last.day)}: the ten largest payers paid ${shareText(last.topTen)}` : ""}. The chart is drawn from ${PAYERS_ENOUGH_DAYS} days on.`;
  return collecting ? kept : `Not collected every day yet: ${kept}`;
}
