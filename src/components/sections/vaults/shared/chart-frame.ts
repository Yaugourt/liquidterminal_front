import { niceTicks } from "@/components/socle/charts/useMeasuredWidth";
import { clockText, dayText, DAY_MS } from "./format";

const HOUR = 3_600_000;
const STEPS = [HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY_MS, 2 * DAY_MS, 3 * DAY_MS, 5 * DAY_MS, 7 * DAY_MS, 14 * DAY_MS];
const MONTHS = [1, 2, 3, 6, 12, 24];

const monthText = (ms: number) => `${dayText(ms).replace(/^\d+ /, "")} ${new Date(ms).getUTCFullYear()}`;

/** The marks of a time axis: round UTC hours, days or months, as many as fit at `markPx` each, and never closer than `least` (bars of one day get no mark at noon). */
export function timeMarks(from: number, to: number, width: number, markPx = 74, least = 0): { at: number; text: string }[] {
  const span = to - from;
  if (span <= 0 || width <= 0) return [];
  const most = Math.max(1, Math.floor(width / markPx));
  const step = STEPS.find((ms) => ms >= least && span / ms <= most);
  const out: { at: number; text: string }[] = [];
  if (step !== undefined) {
    for (let at = Math.ceil(from / step) * step; at <= to; at += step) out.push({ at, text: step < DAY_MS && at % DAY_MS !== 0 ? clockText(at) : dayText(at) });
    return out;
  }
  const months = MONTHS.find((n) => span / (n * 30.44 * DAY_MS) <= most) ?? 24;
  const start = new Date(from);
  let index = Math.ceil((start.getUTCFullYear() * 12 + start.getUTCMonth() + 1) / months) * months;
  for (;;) {
    const at = Date.UTC(Math.floor(index / 12), index % 12, 1);
    if (at > to) return out;
    if (at >= from) out.push({ at, text: monthText(at) });
    index += months;
  }
}

/** The marks of a value axis inside `low..high`: at least two when the span allows it. */
export const valueTicks = (low: number, high: number, count = 4) => niceTicks(low, high, count).filter((tick) => tick >= low - 1e-9 && tick <= high + 1e-9);

/** Marks that would run past an edge are pushed inside; two that would touch keep the first. */
export function placeMarks(marks: readonly { x: number; text: string }[], left: number, right: number): { x: number; text: string }[] {
  const out: { x: number; text: string }[] = [];
  let end = -Infinity;
  for (const mark of marks) {
    const half = mark.text.length * 3.7;
    const x = Math.min(Math.max(mark.x, left + half), right - half);
    if (Math.abs(x - mark.x) > half || x - half < end + 10) continue;
    out.push({ x, text: mark.text });
    end = x + half;
  }
  return out;
}
