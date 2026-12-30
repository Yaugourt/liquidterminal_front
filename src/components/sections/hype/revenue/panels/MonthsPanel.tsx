"use client";

import { Panel } from "@/components/socle/Panel";
import { useViewRows } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { HypeBlock, RevenueDaily } from "@/services/hype";
import { BarChart } from "../../shared/BarChart";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { monthYearText, plural, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { Twin, useTwinPart } from "../../shared/Twin";
import { MONTH_COLUMNS } from "../columns";
import { incomeMonths, type IncomeMonth } from "../trends";

const HEIGHT = 230;
export const monthText = (month: string) => monthYearText(`${month}-01`);

function MonthsChart({ months, height }: { months: readonly IncomeMonth[]; height: number }) {
  return (
    <BarChart
      height={height}
      slots={months.map((row, i) => ({ key: row.month, mark: monthText(row.month), running: i === months.length - 1 && row.days < row.of, stacks: [[{ value: row.usd - row.estimatedUsd, ink: "blue" }, { value: row.estimatedUsd, ink: "blue", estimated: true }]] }))}
      label="Income of the protocol per calendar month, in dollars, without the reserve payments"
      axisText={formatUsdAxis}
      totalText={usdText}
      tip={(i) => {
        const row = months[i];
        return (
          <>
            <TipTitle>{monthText(row.month)}{row.days < row.of && `, ${plural(row.days, "day")} of ${row.of}`}</TipTitle>
            <TipLine><TipFigure label="Income" value={usdText(row.usd)} /></TipLine>
            <TipLine><TipFigure label="Per day" value={usdText(row.perDayUsd)} /></TipLine>
            <TipLine><TipFigure label="Of which estimated" value={usdText(row.estimatedUsd)} /></TipLine>
            {row.reserveUsd > 0 && <TipLine><TipFigure label="Reserve payment, not drawn" value={usdText(row.reserveUsd)} /></TipLine>}
          </>
        );
      }}
    />
  );
}

/** The income of each calendar month: bars in Charts, one row a month in Tables. */
export function MonthsPanel({ block, state }: { block: HypeBlock<RevenueDaily> | null; state: HypePanelProps }) {
  const part = useTwinPart("chart");
  const shown = useViewRows(12, 60);
  const data = block?.data;
  const months = data ? incomeMonths(data) : [];
  const whole = months.filter((row) => row.days === row.of);
  const best = whole.length > 0 ? whole.reduce((top, row) => (row.usd > top.usd ? row : top)) : null;
  const last = months.at(-1);
  return (
    <Panel
      id="revenue-months"
      title={part === "chart" ? "Which months earned the most?" : "Month by month"}
      suffix="calendar months, UTC"
      {...state}
      status={data && months.length === 0 ? "empty" : state.status}
      emptyLabel="No day has its whole income"
      capture={{ filename: "hype-income-by-month" }}
      figures={
        best && last ? (
          <Figs>
            <Fig lead label="Best whole month" value={usdText(best.usd)} sub={monthText(best.month)} />
            <Fig label={`${monthText(last.month)}${last.days < last.of ? ", so far" : ""}`} value={usdText(last.usd)} sub={`${usdText(last.perDayUsd)} a day, ${plural(last.days, "day")}`} />
          </Figs>
        ) : null
      }
      legend={
        <>
          {part === "chart" && <><Key ink="blue">Measured</Key><Key ink="blue" fill="estimated">Estimated</Key></>}
          <Key>Without the reserve payments</Key>
          {last && last.days < last.of && <Key>{`${monthText(last.month)} has ${plural(last.days, "day")} of ${last.of}`}</Key>}
          <ReadNotes block={block} />
        </>
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {months.length > 0 && (
        <Twin
          part={part}
          chart={<RowFill height={HEIGHT}>{(height) => <MonthsChart months={months} height={height} />}</RowFill>}
          table={<FoldTable caption="Income of the protocol by calendar month" columns={MONTH_COLUMNS} rows={[...months].reverse().slice(0, shown)} rowId={(row) => row.month} />}
        />
      )}
    </Panel>
  );
}
