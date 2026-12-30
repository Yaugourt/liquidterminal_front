"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, HypePrice } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { dayYearText, plural, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import { LinesChart } from "../../shared/LinesChart";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { VOLATILITY_DAYS, volatility } from "../trends";
import { COIN_INK } from "./PricePanel";

const HEIGHT = 230;

/** How wild are the days of HYPE beside those of BTC? The spread of their daily changes over a rolling month. */
export function VolatilityPanel({ block, state }: { block: HypeBlock<HypePrice> | null; state: HypePanelProps }) {
  const data = block?.data;
  const view = useMemo(() => (data ? volatility(data) : null), [data]);
  return (
    <Panel
      id="hype-volatility"
      title="Is HYPE wilder than BTC?"
      {...state}
      status={data && !view ? "empty" : state.status}
      emptyLabel={`${VOLATILITY_DAYS} days of closes are needed`}
      capture={{ filename: "hype-volatility" }}
      figures={
        view && (
          <Figs>
            <Fig lead label="HYPE over BTC" value={`x${(view.now.hype / view.now.btc).toFixed(2)}`} sub={view.wilder.days === view.wilder.of ? `wilder on all ${plural(view.wilder.of, "day")}` : `wilder on ${shareText(view.wilder.days / view.wilder.of)} of days`} />
            <Fig label="HYPE, a year" value={shareText(view.now.hype)} sub={`BTC ${shareText(view.now.btc)}`} />
          </Figs>
        )
      }
      legend={
        <>
          <Key ink={COIN_INK.hype}>HYPE</Key>
          <Key ink={COIN_INK.btc}>BTC</Key>
          <Key>{`Standard deviation of the daily changes over ${VOLATILITY_DAYS} days, brought to a year`}</Key>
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
              scale="zero"
              series={[{ id: "btc", ink: COIN_INK.btc, values: view.btc }, { id: "hype", ink: COIN_INK.hype, values: view.hype }]}
              label={`Volatility of HYPE and BTC over the ${VOLATILITY_DAYS} days before each day, brought to a year`}
              axisText={(v) => `${Math.round(v * 100)}%`}
              describe={(i) => `${dayYearText(view.days[i])}: HYPE ${shareText(view.hype[i]) || "not known"}, BTC ${shareText(view.btc[i]) || "not known"}`}
              tip={(i) => (
                <>
                  <TipTitle>{`${VOLATILITY_DAYS} days to ${dayYearText(view.days[i])}`}</TipTitle>
                  <TipLine><TipFigure label="HYPE" value={shareText(view.hype[i]) || "not known"} /></TipLine>
                  <TipLine><TipFigure label="BTC" value={shareText(view.btc[i]) || "not known"} /></TipLine>
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
