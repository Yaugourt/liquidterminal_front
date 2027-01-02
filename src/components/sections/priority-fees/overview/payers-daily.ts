import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { PAYERS_DAILY_REASON, type PayersByDay, type PayersDaily, type PayersDay } from "@/services/priority-fees/payers-daily";
import { shareText } from "./model";

/* The payers day by day, pure: apart from `model.ts`, whose contract check loads no service. */

/** A chart of the payers is drawn from this many days kept: under it, the days are said in a line. */
export const PAYERS_ENOUGH_DAYS = 7;
/** The days before a day its payers are compared with. */
export const PAYERS_WINDOW = 30;
/** A median of counts can fall between two: "6.5". */
export const freshText = (median: number) => String(Number(median.toFixed(1)));

/** A day is kept when its ranking is: `readAt` says so. A share also needs the HYPE of the whole day, which is another read. */
export const isKept = (day: PayersDay): boolean => day.readAt !== null;
/** The days kept that have no share of the ten largest. */
export const withoutShare = ({ days }: PayersByDay): number => days.filter((day) => isKept(day) && day.topTen === null).length;
/** Why a day has no share of the ten largest; null when it has one. */
export function noShareReason(day: PayersDay): string | null {
  if (day.topTen !== null) return null;
  if (!isKept(day)) return "The payers of this day were not kept";
  return day.hype === null ? "Payers kept, total HYPE of the day missing: no share" : "Payers kept, but they hold more HYPE than the total: no share";
}

/** What is said in place of the chart: nothing collected yet, or too few days for a line. Null when there is a chart to draw, or the read itself failed. */
export function payersDailyLine(answer: PayersDaily | null): string | null {
  if (!answer) return null;
  const { block, collecting } = answer;
  if (block.data === null) {
    if (block.reasons.includes(PAYERS_DAILY_REASON.OFF)) return "Not collected: this reading is switched off. It shows how much the ten largest payers pay each day, and how many payers are new.";
    return block.reasons.includes(PAYERS_DAILY_REASON.WAITING) ? "The first day is not kept yet: one is added after each midnight UTC." : null;
  }
  const { days, summary } = block.data;
  if (summary.days >= PAYERS_ENOUGH_DAYS) return null;
  const held = days.filter(isKept).length;
  const none = withoutShare(block.data);
  const last = [...days].reverse().find((day) => day.topTen !== null);
  const said =
    none === held && held > 0
      ? " with no share: the total HYPE of these days is missing or too low"
      : none > 0
        ? `, ${held - none} with a share: the total HYPE of the others is missing or too low`
        : last
          ? `, the last one ${formatUtcDay(last.day)}: the ten largest payers paid ${shareText(last.topTen)}`
          : "";
  const kept = `${held} ${held === 1 ? "day" : "days"} kept${said}. The chart is drawn from ${PAYERS_ENOUGH_DAYS} days${none > 0 ? " with a share" : ""} on.`;
  return collecting ? kept : `Not collected every day yet: ${kept}`;
}
