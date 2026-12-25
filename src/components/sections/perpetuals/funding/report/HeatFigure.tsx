"use client";

import { useCallback } from "react";
import { splitMarketId, DexTag } from "@/components/socle/DexTag";
import { HeatGrid } from "@/components/socle/charts/HeatGrid";
import { dayMarks, type HeatFigures } from "../heat-model";
import { axisLabels, describeCell, HeatTip, paintOf } from "../heat-parts";
import { HeatScale } from "../panels/HeatScale";

/**
 * The hour by hour grid on paper: the same drawing as the screen's heat panel, for the markets the Report names,
 * with its scale under it. The rows are not buttons here (the Report opens nothing).
 */
export function HeatFigure({ figures }: { figures: HeatFigures }) {
  const paint = useCallback((row: number, column: number) => paintOf(figures.rows[row]?.rates[column]), [figures]);
  return (
    <div>
      <HeatGrid
        rowCount={figures.rows.length}
        columnCount={figures.times.length}
        label={`Hourly funding of the ${figures.rows.length} largest markets over ${figures.days} days`}
        paint={paint}
        axis={axisLabels(dayMarks(figures.times))}
        rowLabel={(row) => {
          const { name, dex } = splitMarketId(figures.rows[row].id);
          return (
            <span className="flex min-w-0 items-center">
              <span className="min-w-0 truncate">{name}</span>
              {dex && <DexTag>{dex}</DexTag>}
            </span>
          );
        }}
        describe={(row, column) => describeCell(figures, row, column)}
        tip={(row, column) => <HeatTip figures={figures} row={row} column={column} />}
      />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
        <HeatScale />
      </div>
    </div>
  );
}
