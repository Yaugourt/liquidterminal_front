import { formatCount } from "@/lib/formatters/numberFormatting";

/** A number on a scale: 0, 500, 2K, 1.5M. */
export function formatCompactAxis(n: number): string {
  const short = (value: number, unit: string) => `${Number(value.toFixed(1))}${unit}`;
  return n >= 1e6 ? short(n / 1e6, "M") : n >= 1e3 ? short(n / 1e3, "K") : n < 10 ? String(Number(n.toFixed(1))) : formatCount(n);
}
