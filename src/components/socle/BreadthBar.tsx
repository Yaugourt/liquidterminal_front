import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { SplitBar } from "./SplitBar";
import type { BarTone } from "./tones";

interface BreadthSide {
  /** "up", "down", "longs pay". */
  label: string;
  /** How many. */
  count: number;
  tone: BarTone;
}

/**
 * A two-sided count over its split bar: "13 up ... down 149". The number takes
 * the colour of its side when that side is a direction (`up`, `down`).
 */
export function BreadthBar({ left, right, className }: { left: BreadthSide; right: BreadthSide; className?: string }) {
  const count = (side: BreadthSide) => (
    <b className={cn("mono text-[13px] font-medium", side.tone === "up" ? "text-up" : side.tone === "down" ? "text-down" : "text-text-primary")}>{formatCount(side.count)}</b>
  );
  return (
    <div className={cn("mb-4", className)}>
      <div className="mb-2 flex justify-between gap-3 whitespace-nowrap text-[12px] leading-4 text-text-secondary">
        <span>
          {count(left)} {left.label}
        </span>
        <span>
          {right.label} {count(right)}
        </span>
      </div>
      <SplitBar parts={[{ value: left.count, tone: left.tone }, { value: right.count, tone: right.tone }]} />
    </div>
  );
}
