"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { HypeBlock, RevenueDaily } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { changeText, dayYearText, plural, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import { LinesChart } from "../../shared/LinesChart";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { twoYears, whyNoTwoYears } from "../trends";

const HEIGHT = 280;

/** The running total of the last 365 days over the one of the 365 days before. */
export function TwoYearsPanel({ block, state }: { block: HypeBlock<RevenueDaily> | null; state: HypePanelProps }) {
  const data = block?.data;
  const view = useMemo(() => (data ? twoYears(data) : null), [data]);
  const end = view ? view.days.length - 1 : 0;
  return (
    <Panel
      id="revenue-two-years"
      title="Does Hyperliquid earn more than a year ago?"
      {...state}
      status={data && !view ? "empty" : state.status}
      emptyLabel={data && !view ? whyNoTwoYears(data) : undefined}
      capture={{ filename: "hype-income-against-last-year" }}
      figures={
        view && (
          <Figs>
            <Fig lead label="Last 365 days" value={usdText(view.lastTotal)} sub={`to ${dayYearText(view.days[end])}`} />
            <Fig label="The 365 days before" value={usdText(view.beforeTotal)} sub={`to ${dayYearText(view.beforeDays[end])}`} />
            <Fig label="Change" value={changeText(view.lastTotal / view.beforeTotal - 1)} />
          </Figs>
        )
      }
      legend={
        view && (
          <>
            <Key ink="blue">Last 365 days</Key>
            <Key ink="grey">The 365 days before</Key>
            <Key>Running totals, without the reserve payments</Key>
            {view.notRead > 0 && <Key>{`${plural(view.notRead, "day")} not read: the totals lack them`}</Key>}
            <ReadNotes block={block} income />
          </>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {view && (
        <RowFill height={HEIGHT}>
          {(height) => (
            <LinesChart
              days={view.days}
              height={height}
              scale="zero"
              series={[
                { id: "before", ink: "grey", values: view.before },
                { id: "last", ink: "blue", values: view.last },
              ]}
              label="Income of the protocol added up day after day, the last 365 days and the 365 days before"
              axisText={formatUsdAxis}
              describe={(i) => `Day ${i + 1}: ${usdText(view.last[i]) || "not read"} against ${usdText(view.before[i]) || "not read"} a year before`}
              tip={(i) => (
                <>
                  <TipTitle>{`Day ${i + 1} of 365`}</TipTitle>
                  <TipLine><TipFigure label={`To ${dayYearText(view.days[i])}`} value={usdText(view.last[i]) || "not read"} /></TipLine>
                  <TipLine><TipFigure label={`To ${dayYearText(view.beforeDays[i])}`} value={usdText(view.before[i]) || "not read"} /></TipLine>
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
