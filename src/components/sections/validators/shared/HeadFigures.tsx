import type { ReactNode } from "react";
import { ReportFigure } from "../../perpetuals/shared/report-parts";
import { HATCH, INK, type InkId } from "./ink";

/*
 * The figures beside the title of a Report. The Stablecoins, Vaults, HYPE and Validators sections each keep this same file, so their
 * Reports open the same way. To move into the kit.
 */

/** One figure of the head: what it draws, and a note with its source number. */
export interface HeadFigure {
  id: string;
  caption: string;
  note: ReactNode;
  drawing: ReactNode;
}

/** The numbered figures of the head, one under the other. Nothing to draw gives nothing: the sheet then opens on one column. */
export function headFigures(figures: readonly HeadFigure[]): ReactNode {
  if (figures.length === 0) return undefined;
  return (
    <div className="grid gap-7">
      {figures.map((figure, index) => (
        <ReportFigure key={figure.id} label={`Figure ${index + 1}`} caption={figure.caption} note={figure.note}>
          {figure.drawing}
        </ReportFigure>
      ))}
    </div>
  );
}

export interface BarRow {
  id: string;
  label: string;
  /** Drawn one after the other from zero, or from `from`. */
  parts: readonly { value: number; ink: InkId; estimated?: boolean }[];
  from?: number;
  value: string;
  /** A second figure: a share, a count, a word. */
  more?: string;
}

/** Named amounts as bars on one scale from zero, each with its figure written. `max` is the whole when the bars are parts of it. */
export function BarRows({ rows, max, heads }: { rows: readonly BarRow[]; max?: number; heads?: { label: string; value: string; more?: string } }) {
  const top = max ?? Math.max(...rows.map((row) => (row.from ?? 0) + row.parts.reduce((sum, part) => sum + Math.abs(part.value), 0)));
  const withMore = rows.some((row) => row.more !== undefined);
  const width = (value: number) => `${top > 0 ? Math.min(100, (Math.abs(value) / top) * 100) : 0}%`;
  const line = "col-span-full grid grid-cols-subgrid items-center border-b border-border-subtle";
  return (
    <ul className="grid gap-x-3 text-[13px] leading-5" style={{ gridTemplateColumns: `fit-content(46%) minmax(0,1fr) max-content${withMore ? " max-content" : ""}` }}>
      {heads && (
        <li className={`${line} pb-1 text-[12px] text-text-tertiary`}>
          <span className="col-span-2">{heads.label}</span>
          <span className="text-right">{heads.value}</span>
          {withMore && <span className="text-right">{heads.more}</span>}
        </li>
      )}
      {rows.map((row) => (
        <li key={row.id} className={`${line} py-2`}>
          <span>{row.label}</span>
          <span aria-hidden className="flex h-2.5">
            {row.from !== undefined && row.from > 0 && <i style={{ width: width(row.from) }} />}
            {row.parts.map((part, index) =>
              part.value === 0 ? null : (
                <i key={index} style={{ width: width(part.value), ...(part.estimated ? { backgroundImage: HATCH } : {}) }} className={`min-w-0.5 ${part.estimated ? INK[part.ink].text : INK[part.ink].bg}`} />
              )
            )}
          </span>
          <span className="mono text-right">{row.value}</span>
          {withMore && <span className="mono text-right text-text-secondary">{row.more}</span>}
        </li>
      ))}
    </ul>
  );
}
