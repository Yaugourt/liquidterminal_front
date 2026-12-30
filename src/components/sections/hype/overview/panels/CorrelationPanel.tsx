"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, HypePrice } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { dayYearText } from "../../shared/format";
import { Key } from "../../shared/ink";
import { LinesChart } from "../../shared/LinesChart";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { correlation, CORRELATION_DAYS } from "../trends";

const HEIGHT = 230;

/** Do HYPE and BTC go up and down on the same days? Their correlation over a rolling window. */
export function CorrelationPanel({ block, state }: { block: HypeBlock<HypePrice> | null; state: HypePanelProps }) {
  const data = block?.data;
  const view = useMemo(() => (data ? correlation(data) : null), [data]);
  return (
    <Panel
      id="hype-correlation"
      title="Does HYPE move with BTC?"
      {...state}
      status={data && !view ? "empty" : state.status}
      emptyLabel={`${CORRELATION_DAYS} days of closes are needed`}
      capture={{ filename: "hype-btc-correlation" }}
      figures={
        view && (
          <Figs>
            <Fig lead label="Last 60 days" value={view.now.toFixed(2)} />
            <Fig label="Highest" value={view.highest.value.toFixed(2)} sub={dayYearText(view.highest.day)} />
            <Fig label="Lowest" value={view.lowest.value.toFixed(2)} sub={dayYearText(view.lowest.day)} />
          </Figs>
        )
      }
      legend={
        <>
          <Key>1: they move together every day. 0: no link between their days</Key>
          <Key>{`From the daily changes of the ${CORRELATION_DAYS} days before each point, close to close`}</Key>
          <ReadNotes block={block} />
        </>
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
              series={[{ id: "correlation", ink: "white", values: view.values }]}
              scale={view.lowest.value >= 0 ? "zero" : "fit"}
              level={view.lowest.value < 0 ? { value: 0, text: "No link" } : undefined}
              label={`Correlation of the daily changes of HYPE and BTC over the ${CORRELATION_DAYS} days before each day`}
              axisText={(v) => v.toFixed(1)}
              describe={(i) => `${dayYearText(view.days[i])}: ${view.values[i]?.toFixed(2) ?? "not known"}`}
              tip={(i) => (
                <>
                  <TipTitle>{`${CORRELATION_DAYS} days to ${dayYearText(view.days[i])}`}</TipTitle>
                  <TipLine><TipFigure label="Correlation" value={view.values[i]?.toFixed(2) ?? "not known"} /></TipLine>
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
