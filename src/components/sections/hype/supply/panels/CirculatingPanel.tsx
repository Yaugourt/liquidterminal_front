"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, SupplyGlance, SupplyStaking } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { hypeText, shareText } from "../../shared/format";
import { Key, type InkId } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowsChart } from "../../shared/RowsChart";
import { circulatingParts, type CirculatingPart } from "../model";

export const WHERE: Record<CirculatingPart["id"], { label: string; sub: string; ink: InkId }> = {
  staked: { label: "Staked", sub: "with the validators", ink: "indigo" },
  hyperEvm: { label: "On HyperEVM", sub: "held for it by the system address", ink: "blue" },
  rest: { label: "Not staked, on HyperCore", sub: "everything else", ink: "grey" },
};

/** How much of the HYPE that circulates is staked, is on HyperEVM, or is free on HyperCore. From three readings the page already has. */
export function CirculatingPanel({ glance, staking, state }: { glance: HypeBlock<SupplyGlance> | null; staking: HypeBlock<SupplyStaking> | null; state: HypePanelProps }) {
  const parts = circulatingParts(glance?.data, staking?.data);
  const circulating = glance?.data?.circulatingHype ?? null;
  return (
    <Panel
      id="supply-circulating"
      title="Where does the circulating HYPE sit?"
      {...state}
      status={parts === null && (state.status === "ready" || state.status === "partial" || state.status === "stale") ? "empty" : state.status}
      emptyLabel="The stake or the HyperEVM balance was not read"
      capture={{ filename: "hype-where-circulating" }}
      figures={
        parts && (
          <Figs>
            <Fig lead label="Circulating" value={hypeText(circulating)} sub="Hyperliquid's own figure" />
            <Fig label="Staked or on HyperEVM" value={shareText(parts[0].share + parts[1].share)} sub={`${hypeText(parts[0].hype + parts[1].hype)} HYPE`} />
          </Figs>
        )
      }
      legend={
        <>
          <Key>Share of the circulating supply; the stake of the non-circulating address is left out</Key>
          <Key>HYPE staked through an app counts as staked</Key>
          <ReadNotes block={staking} />
        </>
      }
      skeleton="block"
      reserveHeight={210}
    >
      {parts && (
        <RowsChart
          label="The circulating supply of HYPE by where it sits"
          max={1}
          rowHeight={70}
          phoneRowHeight={64}
          rows={parts.map((part) => ({ id: part.id, label: WHERE[part.id].label, sub: WHERE[part.id].sub, bars: [[{ value: part.share, ink: WHERE[part.id].ink }]], values: [shareText(part.share)] }))}
          tip={(i) => (
            <>
              <TipTitle>{WHERE[parts[i].id].label}</TipTitle>
              <TipLine><TipFigure label="HYPE" value={hypeText(parts[i].hype)} /><TipFigure label="Of circulating" value={shareText(parts[i].share)} /></TipLine>
            </>
          )}
        />
      )}
    </Panel>
  );
}
