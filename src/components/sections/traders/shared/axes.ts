import { niceTicks } from "@/components/socle/charts/useMeasuredWidth";
import type { DotAxis, DotRule } from "../../hype/shared/DotChart";

/** A mark written short: `$10M`, `100K`. The zeros after the point say nothing on a scale. */
export const roundText = (text: string) => text.replace(/\.0+(?=\D|$)/, "");

/** A scale of equal ratios around the values given (all above zero): a mark on each power of ten, and on its 2 and 5 when there are few. */
export function logAxis(values: readonly number[], text: (value: number) => string, name: string): DotAxis {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  // A little room past the last dots, and at least one power of ten to read them against.
  const from = low / 1.4;
  const to = Math.max(high * 1.4, from * 10);
  const ticks: { at: number; text: string }[] = [];
  const steps = Math.log10(to / from) < 2.5 ? [1, 2, 5] : [1];
  for (let power = Math.floor(Math.log10(from)); power <= Math.floor(Math.log10(to)); power += 1)
    for (const step of steps) {
      const at = step * 10 ** power;
      if (at >= from && at <= to) ticks.push({ at, text: roundText(text(at)) });
    }
  // A mark on the very edge is written inwards and runs into the one before it.
  if (ticks.length > 3 && ticks[ticks.length - 1].at > to / 1.1) ticks.pop();
  return { from, to, ticks, log: true, name };
}

/** An even scale over the values given, from and to a round mark; with `zero`, it starts at zero. */
export function evenAxis(values: readonly number[], text: (value: number) => string, name: string | undefined, { zero = false, count = 4 } = {}): DotAxis {
  const low = zero ? 0 : Math.min(...values);
  const high = Math.max(...values, zero ? 0 : Number.NEGATIVE_INFINITY);
  const ticks = niceTicks(low, high > low ? high : low + 1, count);
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : Math.abs(high - low) || 1;
  if (ticks.length === 0) ticks.push(low);
  if (ticks[0] > low) ticks.unshift(Number((ticks[0] - step).toFixed(10)));
  if (ticks[ticks.length - 1] < high) ticks.push(Number((ticks[ticks.length - 1] + step).toFixed(10)));
  return { from: ticks[0], to: ticks[ticks.length - 1], ticks: ticks.map((at) => ({ at, text: roundText(text(at)) })), name };
}

/**
 * The lines of equal ratio y / x over two log scales, cut at the edges of the plot: every dot on one of them has that
 * ratio. A ratio whose line would only clip a corner is left out.
 */
export function ratioRules(x: DotAxis, y: DotAxis, ratios: readonly { ratio: number; text: string }[]): DotRule[] {
  return ratios.flatMap(({ ratio, text }) => {
    const from = Math.max(x.from, y.from / ratio);
    const to = Math.min(x.to, y.to / ratio);
    return to > from * 3 ? [{ id: `ratio-${ratio}`, from: [from, from * ratio] as const, to: [to, to * ratio] as const, look: "reference" as const, text }] : [];
  });
}
