"use client";

import { useMemo, useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { HypeBlock, HypePrice } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { changeText, countText, plural, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { btcFalls, type PriceRangeKey } from "../model";
import { FallsChart } from "./FallsChart";
import { COIN_INK } from "./PricePanel";

type Range = Exclude<PriceRangeKey, "30d">;
const RANGES: ReadonlyArray<{ value: Range; label: string }> = [
  { value: "90d", label: "90d" },
  { value: "52w", label: "52w" },
  { value: "all", label: "All" },
];

/** When BTC falls, does HYPE fall more? From the daily closes the Price panel already reads. */
export function FallsPanel({ block, state }: { block: HypeBlock<HypePrice> | null; state: HypePanelProps }) {
  const [range, setRange] = useState<Range>("52w");
  const data = block?.data;
  const view = useMemo(() => (data ? btcFalls(data, range) : null), [data, range]);
  return (
    <Panel
      id="hype-btc-falls"
      title="Does HYPE fall more when BTC falls?"
      suffix="daily change, UTC"
      {...state}
      status={data != null && view === null ? "empty" : state.status}
      emptyLabel="BTC fell on too few days of this range"
      controlWraps
      control={<PanelSegment label="Range" options={RANGES} value={range} onChange={setRange} />}
      capture={{ filename: "hype-when-btc-falls" }}
      figures={
        view && (
          <Figs>
            <Fig lead label="HYPE fell more" value={shareText(view.falls.more / view.falls.days)} sub={`${countText(view.falls.more)} of the ${plural(view.falls.days, "day")} BTC fell`} />
            <Fig label="HYPE rose" value={shareText(view.falls.rose / view.falls.days)} sub={`${countText(view.falls.rose)} of those days`} />
            <Fig label="HYPE, median of those days" value={changeText(view.falls.hype)} sub={`BTC ${changeText(view.falls.btc)}`} />
            {view.big.days > 0 && <Fig label="BTC down 3% or more" value={`${countText(view.big.more)} of ${countText(view.big.days)}`} sub="days HYPE fell more" />}
          </Figs>
        )
      }
      legend={
        view && (
          <>
            <Key ink={COIN_INK.hype}>BTC fell, HYPE fell more</Key>
            <Key ink={COIN_INK.btc}>BTC fell, HYPE did not fall more</Key>
            <Key ink="dim">BTC did not fall</Key>
            {view.scale.held > 0 && <Key>{`${plural(view.scale.held, "day")} past the scale: open dots on the edge`}</Key>}
            {view.notKnown > 0 && <Key>{`${plural(view.notKnown, "day")} without a close: not drawn`}</Key>}
            <Key>Past days, not a forecast</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={320}
    >
      {view && <RowFill height={320}>{(height) => <FallsChart view={view} height={height} />}</RowFill>}
    </Panel>
  );
}
