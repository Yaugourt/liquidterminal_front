import { formatPct } from "@/lib/formatters/numberFormatting";
import { annualPercent, HEAT_FULL_PERCENT, heatLevel } from "../heat-model";

/** Annual rates, in percent, where the bar has a colour stop (the last one is where a cell is drawn at full strength). */
const STOPS = [0, 1, 2.5, 5, 10, 20, 35, 50, 75, HEAT_FULL_PERCENT];
/** The faintest a cell with a value is drawn: the same floor as the grid's canvas. */
const ALPHA_FLOOR = 0.14;

/** Position (0 to 1 from the centre) and opacity of an annual rate on the bar. */
const stop = (percent: number) => {
  const { strength } = heatLevel(percent / annualPercent(1));
  return { strength, alpha: ALPHA_FLOOR + (1 - ALPHA_FLOOR) * strength };
};

/**
 * The legend of the heat grid: one bar, zero in the middle, shorts pay to the left in the series hue and longs
 * pay to the right in ink, each side running out to 100 % a year (a rate beyond is drawn at full strength). The
 * stops sit where the grid's square-root scale puts them, so the usual +11 % a year reads as a visible shade.
 * The colours are the tokens the grid is drawn with.
 */
export function HeatScale() {
  const side = (token: string, direction: 1 | -1) => STOPS.map((percent) => `rgb(var(${token}) / ${stop(percent).alpha.toFixed(3)}) ${(50 + direction * stop(percent).strength * 50).toFixed(1)}%`);
  const gradient = `linear-gradient(to right, ${side("--series-2", -1).reverse().join(", ")}, ${side("--text-primary", 1).join(", ")})`;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>Shorts pay</span>
      <span className="mono text-text-tertiary">{formatPct(-HEAT_FULL_PERCENT, { from: "percent", decimals: 0 })}</span>
      <span aria-hidden className="relative inline-block h-3 w-32 shrink-0 min-[761px]:w-40 rounded-[2px]" style={{ backgroundImage: gradient }}>
        <i className="absolute -bottom-1 left-1/2 h-1 w-px bg-border-strong" />
      </span>
      <span className="mono text-text-tertiary">{formatPct(HEAT_FULL_PERCENT, { from: "percent", signed: true, decimals: 0 })}</span>
      <span>Longs pay</span>
      <span>a year</span>
    </span>
  );
}
