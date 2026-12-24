import { cn } from "@/lib/utils";

/** The one size of a sparkline in every panel (DS 4.2). */
export const SPARK_WIDTH = 48;
export const SPARK_HEIGHT = 18;

interface SparkProps {
  /** The series, oldest first. A `null` is a gap: the line breaks there, it is never bridged or filled in. */
  values: ReadonlyArray<number | null>;
  width?: number;
  height?: number;
  /** Draw a dotted line at zero when the series crosses it (funding, a change). */
  zeroLine?: boolean;
  /** Accessible description, e.g. "7 day price". The line is decorative when absent. */
  label?: string;
  className?: string;
}

/**
 * A 48 x 18 line of a series: neutral ink, 1.25 px, no fill, no end dot. Fewer
 * than two real points draws nothing (an empty slot of the same width): no
 * invented history. Inside a `group/row` element it takes the primary ink while
 * the row is hovered.
 */
export function Spark({ values, width = SPARK_WIDTH, height = SPARK_HEIGHT, zeroLine = false, label, className }: SparkProps) {
  const real = values.filter((value): value is number => value != null && Number.isFinite(value));
  if (real.length < 2) return <span aria-hidden style={{ width, height }} className={cn("inline-block", className)} />;

  let low = Math.min(...real);
  let high = Math.max(...real);
  if (zeroLine) {
    low = Math.min(low, 0);
    high = Math.max(high, 0);
  }
  // A flat series would divide by zero: give it a span so it draws a middle line.
  if (high === low) {
    high += 1;
    low -= 1;
  }
  const x = (index: number) => (index / (values.length - 1)) * (width - 2) + 1;
  const y = (value: number) => 1.5 + (height - 3) * (1 - (value - low) / (high - low));

  // One polyline per run of consecutive points; a lone point between two gaps has no line to draw.
  const runs: string[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length >= 2) runs.push(current.join(" "));
    current = [];
  };
  values.forEach((value, index) => {
    if (value == null || !Number.isFinite(value)) flush();
    else current.push(`${x(index).toFixed(1)},${y(value).toFixed(1)}`);
  });
  flush();

  const crossesZero = zeroLine && low < 0 && high > 0;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      overflow="visible"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("block", className)}
    >
      {crossesZero && <line x1={0} x2={width} y1={y(0).toFixed(1)} y2={y(0).toFixed(1)} className="stroke-border-strong" strokeWidth={1} strokeDasharray="2 2" />}
      {runs.map((points) => (
        <polyline
          key={points}
          points={points}
          fill="none"
          strokeWidth={1.25}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="stroke-text-secondary group-hover/row:stroke-text-primary"
        />
      ))}
    </svg>
  );
}
