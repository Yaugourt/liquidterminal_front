"use client";

import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCompactAxis } from "../../shared/axis";
import { dayYearText, hypeText, priceText, usdText } from "../../shared/format";
import { LinesChart } from "../../shared/LinesChart";
import type { IncomeHypeDay } from "../model";

/** The HYPE a day of income buys, day by day, and its median over 30 days: the same drawing on the Screen and in the Report. */
export function IncomeHypeChart({ rows, cap, height }: { rows: readonly IncomeHypeDay[]; cap?: number; height: number }) {
  return (
    <LinesChart
      days={rows.map((row) => row.day)}
      series={[
        { id: "day", ink: "grey", values: rows.map((row) => row.hype) },
        { id: "median", ink: "blue", values: rows.map((row) => row.median) },
      ]}
      label={`HYPE that a day of protocol income buys at the close of the day, ${dayYearText(rows[0].day)} to ${dayYearText(rows[rows.length - 1].day)}`}
      axisText={formatCompactAxis}
      scale="zero"
      cap={cap}
      height={height}
      describe={(i) => `${dayYearText(rows[i].day)}: ${rows[i].hype === null ? "not known" : `${hypeText(rows[i].hype)} HYPE`}`}
      tip={(i) => {
        const row = rows[i];
        return (
          <>
            <TipTitle>{dayYearText(row.day)}</TipTitle>
            <TipLine><TipFigure label="Income in HYPE" value={hypeText(row.hype) || "not known"} /></TipLine>
            <TipLine><TipFigure label="Income" value={usdText(row.usd) || "not complete"} /></TipLine>
            {row.usd !== null && row.estimatedUsd > 0 && <TipLine><TipFigure label="Of which estimated" value={usdText(row.estimatedUsd)} /></TipLine>}
            <TipLine><TipFigure label="Close of HYPE" value={priceText(row.closeUsd) || "not read"} /></TipLine>
            {row.median !== null && <TipLine><TipFigure label="Median of 30 days" value={hypeText(row.median)} /></TipLine>}
          </>
        );
      }}
    />
  );
}
