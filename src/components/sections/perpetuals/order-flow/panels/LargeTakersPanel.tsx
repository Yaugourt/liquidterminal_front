"use client";

import { useMemo, useState } from "react";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FillFloor, OrderFlowWindow, PerpsOrderFlow } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { floorWithTakers, largeTakers, MIN_TAKER_MARKETS } from "../charts-model";
import { fillClass, FLOORS, floorLabel, held, WINDOWS } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";
import type { LargeSelection } from "./LargePanel";

const pick = (answer: PerpsOrderFlow) => answer.fills;

/**
 * "Large takers by market": on each market with the most large trade dollars, what takers bought against what they
 * sold, on one scale. It follows the size and window of Large trades; where that panel is not on screen (the Charts
 * view) `onSelect` puts the same two switches in this head, and until the visitor picks a size there the panel opens on
 * the largest one that has enough markets. Under 5 markets it draws nothing: the table says it all.
 */
export function LargeTakersPanel({ read, selection, onSelect }: { read: OrderFlowRead; selection: LargeSelection; onSelect?: (change: Partial<LargeSelection>) => void }) {
  const state = useOrderFlowPanel(read, pick);
  const block = read.data?.fills.data ?? null;
  const [picked, setPicked] = useState(false);
  const floor = onSelect && !picked && block ? floorWithTakers(block, selection.floor) : selection.floor;
  const entry = block ? fillClass(block, floor) : null;
  const takers = useMemo(() => (entry ? largeTakers(entry) : null), [entry]);
  const when = block && read.data ? held(block, floor, read.data.updatedAt) : null;
  const lead = takers?.rows[0];
  // A block read in part (the usual case: trades are held since a moment) is not "ok", so too few markets is said here.
  const tooFew = block !== null && (takers?.rows.length ?? 0) < MIN_TAKER_MARKETS;

  return (
    <Panel
      id="perps-of-takers"
      title="Large takers by market"
      suffix={`${floorLabel(floor)} and over`}
      emptyLabel={`Under ${MIN_TAKER_MARKETS} markets at ${floorLabel(floor)} and over`}
      control={
        onSelect && (
          <>
            <PanelSegment label="Size" options={FLOORS.map((floor) => ({ value: String(floor.value), label: floor.label }))} value={String(floor)} onChange={(value) => { setPicked(true); onSelect({ floor: Number(value) as FillFloor }); }} />
            <PanelSegment label="Window" options={WINDOWS} value={selection.window} onChange={(window: OrderFlowWindow) => onSelect({ window })} />
          </>
        )
      }
      controlWraps={onSelect !== undefined}
      capture={{
        filename: "order-flow-large-takers",
        claim: lead && when ? `On ${marketText(lead.id)}, takers of the large trades held ${when.label} bought ${formatUsdFigure(lead.bought)} and sold ${formatUsdFigure(lead.sold)}.` : undefined,
      }}
      legend={
        takers && !tooFew && (
          <>
            <Legend items={[{ label: "Taker buys", tone: "up" }, { label: "Taker sells", tone: "down" }]} />
            <Legend items={[{ label: when ? `$ of the trades held, ${when.label}` : "$ of the trades held" }]} />
            <Legend items={[{ label: "The markets with the most dollars, 10 at most; liquidations left out" }]} />
            {takers.leftOut > 0 && <Legend items={[{ label: `${formatCount(takers.leftOut)} with no known taker not drawn` }]} />}
          </>
        )
      }
      skeletonSize={6}
      reserveHeight={200}
      {...state}
      status={tooFew ? "empty" : state.status}
    >
      {takers && !tooFew && (
        <FlowBars
          caption="What takers bought and sold in large trades, by market"
          words={{ name: "Market", left: "Sells", right: "Buys", end: "Net" }}
          rows={takers.rows}
          name={(row) => <MarketName id={row.id} href={marketHref(row.id)} />}
          rowHeight={32}
          tip={(flow) => {
            const row = takers.rows.find((candidate) => candidate.id === flow.id);
            if (!row) return null;
            return (
              <>
                <TipTitle>{marketText(row.id)}</TipTitle>
                <TipLine>
                  <TipFigure label="Taker buys" value={formatUsdFigure(row.bought)} tone="up" />
                  <TipFigure label="Taker sells" value={formatUsdFigure(row.sold)} tone="down" />
                </TipLine>
                <TipLine>
                  <TipFigure label="Large trades" value={formatCount(row.trades)} />
                  <TipFigure label="Traded" value={formatUsdFigure(row.volumeUsd)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
