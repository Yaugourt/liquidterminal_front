import type { BuilderCodesRates } from "@/services/builder-codes";

/** A rate in basis points: "4.4 bp", or "4.36 bp" where one builder is read alone. */
export const bpText = (value: number, decimals: 1 | 2 = 1) => `${value.toFixed(decimals)} bp`;
/** What a rate takes from an order of $10,000: a basis point is one dollar of it. */
export const onTenThousand = (bp: number) => `$${bp.toFixed(2)} on $10,000`;
/** A class of rates: "4 to 5 bp", "More than 10 bp". */
export const rateText = ({ from, open }: { from: number; open: boolean }) => (open ? `More than ${from} bp` : `${from} to ${from + 1} bp`);

/** Two days further apart than this are two rates: under it the gap is the cents the daily rows are rounded to. */
const FLAT_BP = 0.05;

/** What the rates panel says of its builders: each one's lowest and highest day, how many never move, and the end of the scale. */
export function ratesView(data: BuilderCodesRates) {
  const rows = data.builders.flatMap((builder) => {
    const read = builder.bp.filter((value): value is number => value !== null);
    // Without one day read there is no lowest nor highest to write.
    return read.length === 0 ? [] : [{ ...builder, days: read.length, low: Math.min(...read), high: Math.max(...read) }];
  });
  const byMedian = [...rows].sort((a, b) => a.medianBp - b.medianBp);
  // The scale holds the most a perpetual may be charged and nearly every day; the few spot days past it are held at the edge.
  const values = rows.flatMap((row) => row.bp.filter((value): value is number => value !== null)).sort((a, b) => a - b);
  const most = values[Math.floor((values.length - 1) * 0.98)] ?? 0;
  const top = Math.max(data.limitsBp.perps + 2, Math.ceil(most / 2) * 2);
  return { rows, lowest: byMedian[0] ?? null, highest: byMedian[byMedian.length - 1] ?? null, flat: rows.filter((row) => row.days > 1 && row.high - row.low < FLAT_BP).length, top, past: values.filter((value) => value > top).length };
}
