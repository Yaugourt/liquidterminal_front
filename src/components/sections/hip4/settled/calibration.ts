import { formatCount, formatPct } from "@/lib/formatters/numberFormatting";
import type { CalibrationBucket, CalibrationData, CalibrationRead } from "@/services/hip4/calibration";

/** The words and the sums of "Does 70% happen 70% of the time?", for its panel and its chapter of the Report. */

/** The band the title asks about. */
const ASKED = 0.7;

export const percentText = (value: number) => formatPct(value, { decimals: 0, fallback: "" });
/** A share that may be missing: "n/a" then, never a zero. */
export const shareText = (value: number | null) => (value === null ? "n/a" : percentText(value));
export const bandText = (bucket: CalibrationBucket) => `${Math.round(bucket.from * 100)} to ${percentText(bucket.to)}`;
export const questionsText = (n: number) => `${formatCount(n)} ${n === 1 ? "question" : "questions"}`;
export const cameTrueShare = (bucket: CalibrationBucket) => (bucket.questions === 0 ? null : bucket.cameTrue / bucket.questions);
/** Enough questions for its point to be a firm one. */
export const firm = (bucket: CalibrationBucket, data: CalibrationData) => bucket.questions >= data.minPerPoint;
export const askedBand = (data: CalibrationData) => data.buckets.find((bucket) => bucket.from <= ASKED && ASKED < bucket.to) ?? null;
/** The band the Report writes about: the one asked when it is firm, else the firm one with the most questions. */
export const leadBand = (data: CalibrationData) => {
  const asked = askedBand(data);
  if (asked && firm(asked, data)) return asked;
  return [...data.buckets].filter((bucket) => firm(bucket, data)).sort((a, b) => b.questions - a.questions)[0] ?? null;
};
export const leftOut = ({ left }: CalibrationData) => left.noTrade + left.unread + left.fraction + left.noClosingTime + left.settledBefore;

/** Why outcomes are in no band, the reasons that have any. */
export function leftText({ left }: CalibrationData): string {
  const parts: Array<[number, string]> = [
    [left.noTrade, "with no trade near that moment"],
    [left.settledBefore, "already settled by then"],
    [left.noClosingTime, "with no closing time"],
    [left.fraction, "settled between Yes and No"],
    [left.unread, "that could not be read"],
  ];
  return parts.filter(([n]) => n > 0).map(([n, why]) => `${formatCount(n)} ${why}`).join(", ");
}

/** The figures, or null when there are none to speak of: nothing collected, or no route. */
export const calibrationData = (answer: CalibrationRead | null): CalibrationData | null => (answer?.route ? answer.block.data : null);
