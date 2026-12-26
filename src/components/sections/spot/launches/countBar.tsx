import { BarCell } from "@/components/socle/RankBar";
import { formatCount } from "@/lib/formatters/numberFormatting";

/** A count and its bar against the largest of the column; a count of 0 has no bar. */
export function CountBar({ count, max, tone = "hip3" }: { count: number; max: number; tone?: "hip3" | "muted" }) {
  return (
    <span className="flex w-full min-w-0 items-center gap-2">
      <b className="mono w-9 shrink-0 text-right font-medium">{formatCount(count)}</b>
      <span className="min-w-0 flex-1">{count > 0 && <BarCell segments={[{ value: count, tone }]} max={max} />}</span>
    </span>
  );
}
