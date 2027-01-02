"use client";

import { useMemo } from "react";
import { niceTicks } from "@/components/socle/charts/useMeasuredWidth";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { BuybackPrices, HypeBlock } from "@/services/hype";
import { formatCompactAxis } from "../../shared/axis";
import { Fig, Figs, ReadNotes, Val } from "../../shared/bits";
import { DotChart } from "../../shared/DotChart";
import { changeText, dayYearText, hypeText, plural } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { DAYS_NEEDED, dips } from "../prices";

const HEIGHT = 260;
const FEW = "Under three such days";

/** Does the fund spend more when the price drops? One dot a day: the change of HYPE across, the HYPE bought up. */
export function DipsPanel({ block, state }: { block: HypeBlock<BuybackPrices> | null; state: HypePanelProps }) {
  const data = block?.data;
  const view = useMemo(() => (data ? dips(data) : null), [data]);
  const chart = useMemo(() => {
    if (!view) return null;
    const side = Math.max(...view.rows.map((row) => Math.abs(row.change))) * 1.08;
    const bought = view.rows.map((row) => row.boughtHype);
    const [low, high] = [Math.min(...bought) / 1.15, Math.max(...bought) * 1.15];
    const steps = [1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6];
    return {
      dots: view.rows.map((row) => ({ id: row.day, x: row.change, y: row.boughtHype, ink: row.change < 0 ? ("amber" as const) : ("grey" as const) })),
      rules: [{ id: "flat", from: [0, low] as const, to: [0, high] as const, look: "zero" as const }],
      x: { from: -side, to: side, name: "HYPE, change in the day", ticks: niceTicks(-side, side, 6).map((at) => ({ at, text: `${at > 0 ? "+" : ""}${Number((at * 100).toFixed(1))}%` })) },
      y: { from: low, to: high, log: true, name: "HYPE bought", ticks: steps.filter((at) => at >= low && at <= high).map((at) => ({ at, text: formatCompactAxis(at) })) },
    };
  }, [view]);
  return (
    <Panel
      id="buybacks-dips"
      title="Does the fund buy more when HYPE falls?"
      suffix="by day, UTC"
      {...state}
      status={data && !view ? "empty" : state.status}
      emptyLabel={`Not collected yet, ${DAYS_NEEDED} days needed`}
      capture={{ filename: "hype-buybacks-on-falling-days" }}
      figures={
        view && (
          <Figs>
            <Fig lead label="Median day HYPE fell" value={<Val text={hypeText(view.fell.hype)} reason={FEW} />} sub={`HYPE bought, ${plural(view.fell.days, "day")}`} />
            <Fig label="Median day it rose" value={<Val text={hypeText(view.rose.hype)} reason={FEW} />} sub={plural(view.rose.days, "day")} />
          </Figs>
        )
      }
      legend={
        view && (
          <>
            <Key ink="amber">HYPE closed lower</Key>
            <Key ink="grey">HYPE closed higher</Key>
            <Key>{`${plural(view.rows.length, "day")}: a sign, not a rule. Upward, equal steps are equal ratios`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {view && chart && (
        <RowFill height={HEIGHT}>
          {(height) => (
            <DotChart
              {...chart}
              height={height}
              radius={4.5}
              label="HYPE bought by the Assistance Fund against the change of the price of HYPE, one dot per UTC day"
              describe={(i) => `${dayYearText(view.rows[i].day)}: HYPE ${changeText(view.rows[i].change)}, ${hypeText(view.rows[i].boughtHype)} bought`}
              tip={(i) => (
                <>
                  <TipTitle>{dayYearText(view.rows[i].day)}</TipTitle>
                  <TipLine><TipFigure label="Bought, HYPE" value={hypeText(view.rows[i].boughtHype)} /></TipLine>
                  <TipLine><TipFigure label="HYPE in the day" value={changeText(view.rows[i].change)} /></TipLine>
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
