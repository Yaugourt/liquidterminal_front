"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PriorityFeesOverview } from "@/services/priority-fees";
import { Key } from "../../../hype/shared/ink";
import { LinesChart } from "../../../hype/shared/LinesChart";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { EvenFill } from "../../shared/Twin";
import { COST_WINDOW, fillCosts, type CostUnit, type FillCosts } from "../charts-model";
import { countText, hypeText, usdText } from "../model";
import type { PfRead } from "../read";

const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const pick = (answer: PriorityFeesOverview) => answer.daily;
const UNITS = [
  { value: "usd" as const, label: "Dollars" },
  { value: "hype" as const, label: "HYPE" },
];

/** A figure of the panel in its unit: "$0.23", "0.0035 HYPE". */
export const costText = (value: number | null, unit: CostUnit) => (value === null ? "" : unit === "usd" ? usdText(value) : `${hypeText(value)} HYPE`);

/** The average fee of a paying fill, one value a full day, and the middle of the last seven days over it. */
export function FillCostChart({ costs, unit, height }: { costs: FillCosts; unit: CostUnit; height: number }) {
  const { days } = costs;
  const [value, middle] = unit === "usd" ? (["usd", "middleUsd"] as const) : (["hype", "middleHype"] as const);
  const words = (index: number) => {
    const day = days[index];
    if (day[value] === null) return `${formatUtcDay(day.day)}: not known`;
    return `${formatUtcDay(day.day)}: ${costText(day[value], unit)} a fill${day[middle] === null ? "" : `, ${costText(day[middle], unit)} in the middle of ${COST_WINDOW} days`}`;
  };
  return (
    <div data-chart="pf-cost">
      <LinesChart
        days={days.map((day) => day.day)}
        series={[
          { id: "day", ink: "grey", values: days.map((day) => day[value]) },
          { id: "middle", ink: "blue", values: days.map((day) => day[middle]) },
        ]}
        scale="zero"
        axisText={(tick) => (unit === "usd" ? `$${Number(tick.toFixed(2))}` : String(Number(tick.toFixed(4))))}
        describe={words}
        tip={(index) => (
          <>
            <TipTitle>{formatUtcDay(days[index].day)}</TipTitle>
            {days[index][value] === null ? (
              <TipLine>Not known for this day</TipLine>
            ) : (
              <>
                <TipLine><TipFigure label="Average of the day" value={costText(days[index][value], unit)} /></TipLine>
                {days[index][middle] !== null && <TipLine><TipFigure label={`Middle of ${COST_WINDOW} days`} value={costText(days[index][middle], unit)} /></TipLine>}
              </>
            )}
          </>
        )}
        label={`Order priority a paying fill cost on average, per full UTC day, ${formatUtcDay(days[0].day)} to ${formatUtcDay(days[days.length - 1].day)}`}
        height={height}
      />
    </div>
  );
}

/** Is going first getting dearer? The HYPE of each day over the fills that paid that day, two fields of the daily block. */
export function CostPanel({ read, height }: { read: PfRead; height: number }) {
  const phone = useIsPhone();
  const [asked, setUnit] = useState<CostUnit>("usd");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => fillCosts(data.days) === null });
  const daily = read.data?.daily.data ?? null;
  const costs = useMemo(() => (daily ? fillCosts(daily.days) : null), [daily]);
  // Without a close of HYPE there is no dollar to draw.
  const unit = costs?.usd === null ? "hype" : asked;
  const summary = costs ? (unit === "usd" ? costs.usd : costs.hype) : null;
  return (
    <Panel
      id="pf-cost"
      title="Is going first getting dearer?"
      suffix={summary && !phone ? "a paying fill" : undefined}
      control={costs?.usd && <PanelSegment label="Unit" options={UNITS} value={unit} onChange={setUnit} />}
      capture={{ filename: `priority-cost-a-fill-${unit}` }}
      figures={
        summary && (
          <Figures>
            <Figure label={`Median day, latest ${summary.days}`} value={costText(summary.latest, unit)} sub="average of a paying fill" />
            {summary.before !== null && <Figure label={`The ${summary.days} days before`} size="sm" value={costText(summary.before, unit)} />}
            <Figure label="Highest day" size="sm" value={costText(summary.highest.value, unit)} sub={formatUtcDay(summary.highest.day)} />
          </Figures>
        )
      }
      legend={
        costs && (
          <>
            <Key ink="grey">HYPE burned over the fills that paid, each full UTC day</Key>
            <Key ink="blue">{`Middle of the last ${COST_WINDOW} days`}</Key>
            {unit === "usd" && <Key>Dollars: est., at the close of HYPE that day</Key>}
            <Key>An average: a few large payers can move a day</Key>
            {costs.notCounted > 0 && <Key>{`${countText(costs.notCounted)} ${costs.notCounted === 1 ? "day" : "days"} without a count: the lines are broken there`}</Key>}
          </>
        )
      }
      emptyLabel="Too few days with a count"
      skeletonSize={6}
      reserveHeight={height}
      {...state}
    >
      {costs && <EvenFill height={height}>{(tall) => <FillCostChart costs={costs} unit={unit} height={tall} />}</EvenFill>}
    </Panel>
  );
}
