"use client";

import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { ValueHistory } from "@/services/vaults";
import { leavesZeroOut, NOT_FROM_ZERO } from "./chart-frame";
import { pointText, usdText } from "./format";
import type { HeadFigure } from "./HeadFigures";
import { TimeChart } from "./TimeChart";

/** The value of a vault over 30 days, for the head of a Report; nothing without two points to join. */
export function valueFigure(name: string, history: ValueHistory, source: string, height = 200): HeadFigure[] {
  const points = history.series.month;
  if (points.length < 2) return [];
  const last = points[points.length - 1][0];
  return [
    {
      id: "value",
      caption: `The value of ${name} over 30 days`,
      note: `Deposits and withdrawals included: not a performance. ${leavesZeroOut(points.map((point) => point[1])) ? `${NOT_FROM_ZERO}. ` : ""}${source}`,
      drawing: (
        <TimeChart
          points={points.map((point) => [point[0], point[1]] as const)}
          ink="blue"
          height={height}
          label={`Value of ${name}, 30 days`}
          tip={(index) => (
            <>
              <TipTitle>{pointText(points[index][0], last)}</TipTitle>
              <TipLine><TipFigure label="Value" value={usdText(points[index][1])} /></TipLine>
            </>
          )}
        />
      ),
    },
  ];
}
