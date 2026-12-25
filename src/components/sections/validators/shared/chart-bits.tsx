import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Concentration, ThresholdKey } from "@/services/validators";
import { Fig, Figs, PartsStrip } from "./bits";
import { countText, hypeText, pctText, plural, THRESHOLD_LABEL } from "./format";
import type { InkId } from "./ink";

/** Which threshold the cumulative share passes at this row, if any. */
export function crossedAt(cumulative: number | null, before: number | null): ThresholdKey | null {
  if (cumulative === null) return null;
  const crossed = (limit: number) => cumulative > limit && (before ?? 0) <= limit;
  return crossed(1 / 3) ? "third" : crossed(2 / 3) ? "twoThirds" : null;
}

/** The part of one validator in the active stake, set after those above it, with the marks of one third and two thirds. */
export function OffsetBar({ share, cumulative }: { share: number; cumulative: number }) {
  return (
    <span aria-hidden className="relative block h-2 w-full bg-surface-2">
      <i style={{ width: `${(cumulative - share) * 100}%` }} className="absolute inset-y-0 left-0 bg-series-1 opacity-30" />
      <i style={{ left: `${(cumulative - share) * 100}%`, width: `${share * 100}%` }} className="absolute inset-y-0 min-w-0.5 bg-series-1" />
      {[1, 2].map((third) => (
        <i key={third} style={{ left: `${(third / 3) * 100}%` }} className="absolute -bottom-1 -top-1 w-px bg-text-primary" />
      ))}
    </span>
  );
}

/** Two parts of one whole: the first with its share written large, both named under the bar. */
export function SplitLine({ label, tag, value, part, rest, ink = "indigo", left, right }: { label: ReactNode; tag?: ReactNode; value: string; part: number; rest: number; ink?: InkId; left: string; right: string }) {
  return (
    <div className="mt-4">
      <p className="mb-1.5 flex flex-wrap items-baseline gap-x-2 text-[13px] leading-5">
        <span className="min-w-0">{label}</span>
        {tag}
        <b className="mono ml-auto text-[17px] font-medium leading-6">{value}</b>
      </p>
      <PartsStrip parts={[{ value: part, ink }, { value: rest, ink: "grey" }]} />
      <p className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-[12px] leading-4 text-text-secondary">
        <span>{left}</span>
        <span>{right}</span>
      </p>
    </div>
  );
}

/** The fewest validators over a third, half and two thirds of the active stake. */
export function ThresholdFigs({ of }: { of: Concentration }) {
  return (
    <Figs>
      {of.thresholds.map((row) => (
        <Fig key={row.over} label={`Validators over ${THRESHOLD_LABEL[row.over]}`} value={countText(row.validators)} sub={`${pctText(row.share)} of active stake`} />
      ))}
    </Figs>
  );
}

/** One bar a name group, against the other active validators. */
export function GroupLines({ of }: { of: Concentration }) {
  const active = of.topTen.hype + of.others.hype;
  const count = of.groups.reduce((sum, group) => sum + group.validators, 0) + of.outsideGroups.validators;
  return (
    <>
      {of.groups.map((group) => (
        <SplitLine key={group.key} label={`${group.label} group`} value={pctText(group.share)} part={group.hype} rest={Math.max(0, active - group.hype)} ink="blue" left={`${plural(group.validators, "validator")}, ${hypeText(group.hype)}`} right={`${plural(count - group.validators, "other")}, ${hypeText(active - group.hype)}`} />
      ))}
    </>
  );
}

/** HYPE by day as upright bars from zero, one a day, its figure over it; a day that is only partly counted is lighter, a day with nothing says so. */
export function DayColumns({ days }: { days: readonly { id: string; label: string; value: number; partial: boolean }[] }) {
  const max = Math.max(1, ...days.map((day) => day.value));
  return (
    <ul className="flex items-stretch gap-2 text-[12px] leading-4 max-[760px]:hidden">
      {days.map((day) => (
        <li key={day.id} className="flex min-w-0 flex-1 flex-col">
          <span className="flex h-[150px] flex-col justify-end border-b border-border-strong">
            <span className={cn("mono mb-1 text-center", day.value === 0 && "text-text-secondary")}>{day.value === 0 ? "none" : hypeText(day.value)}</span>
            {day.value > 0 && <i aria-hidden style={{ height: `${(day.value / max) * 124}px` }} className={cn("block min-h-0.5 bg-series-3", day.partial && "opacity-45")} />}
          </span>
          <span className="mt-1.5 text-center text-text-secondary">{`${day.label}${day.partial ? "*" : ""}`}</span>
        </li>
      ))}
    </ul>
  );
}
