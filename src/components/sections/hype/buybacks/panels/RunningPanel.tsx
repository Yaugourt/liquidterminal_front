"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { BuybackDays, HypeBlock } from "@/services/hype";
import { formatCompactAxis } from "../../shared/axis";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { dayText, dayYearText, hypeText, plural, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import { LinesChart } from "../../shared/LinesChart";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { DAYS_NEEDED, runningTotal } from "../prices";

const HEIGHT = 240;

/** How much has the fund bought since the first day we keep? Not since it began. */
export function RunningPanel({ block, state }: { block: HypeBlock<BuybackDays> | null; state: HypePanelProps }) {
  const [measure, setMeasure] = useState<"hype" | "usd">("hype");
  const data = block?.data;
  const view = data ? runningTotal(data.days) : null;
  const text = measure === "hype" ? hypeText : usdText;
  return (
    <Panel
      id="buybacks-running"
      title="How much has the fund bought over the days we keep?"
      suffix={view ? `since ${dayText(view.days[0])}` : undefined}
      {...state}
      status={data && !view ? "empty" : state.status}
      emptyLabel={`Not collected yet, ${DAYS_NEEDED} days needed`}
      control={<PanelSegment label="Measure" options={[{ value: "hype", label: "HYPE" }, { value: "usd", label: "Dollars" }]} value={measure} onChange={setMeasure} />}
      capture={{ filename: "hype-buybacks-running-total" }}
      figures={
        view && (
          <Figs>
            <Fig lead label="Bought, HYPE" value={hypeText(view.totalHype)} sub={plural(view.days.length - view.notRead, "full day")} />
            <Fig label="Spent" value={usdText(view.totalUsd)} />
          </Figs>
        )
      }
      legend={
        view && (
          <>
            <Key ink="violet">{`Running total since ${dayYearText(view.days[0])}, the first day we keep, not since the fund began`}</Key>
            {view.notRead > 0 && <Key>{`${plural(view.notRead, "day")} not read: the total lacks them`}</Key>}
            <ReadNotes block={block} />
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
              series={[{ id: "running", ink: "violet", values: view[measure] }]}
              label={`Total bought by the Assistance Fund since ${dayYearText(view.days[0])}, in ${measure === "hype" ? "HYPE" : "dollars"}`}
              axisText={measure === "hype" ? formatCompactAxis : formatUsdAxis}
              describe={(i) => `${dayYearText(view.days[i])}: ${text(view[measure][i]) || "not read"}`}
              tip={(i) => (
                <>
                  <TipTitle>{`To ${dayYearText(view.days[i])}`}</TipTitle>
                  <TipLine><TipFigure label="HYPE" value={hypeText(view.hype[i]) || "not read"} /></TipLine>
                  <TipLine><TipFigure label="Dollars" value={usdText(view.usd[i]) || "not read"} /></TipLine>
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
