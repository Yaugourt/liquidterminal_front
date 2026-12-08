"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatCount, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { doorToTab } from "../../shared/labels";
import { glance, MOVE_FLOOR_USD, type Glance } from "../model";
import { oldestOf, useMarketsPanel, type MarketsRead } from "../useMarketsPanel";

/** The ribbon's sentence of the Capture image: never on screen. */
function claim(figures: Glance): string {
  return `Hyperliquid lists ${formatCount(figures.markets.total)} tradable perpetual markets: ${formatCount(figures.markets.native)} native and ${formatCount(figures.markets.hip3)} HIP-3; ${formatCount(figures.active.atLeast)} of them trade ${formatUsdAxis(MOVE_FLOOR_USD)} or more a day.`;
}

/** The door of a cell to a tab that is built, or nothing: an unbuilt tab gives the cell no link. */
function door(label: string): string | undefined {
  const target = doorToTab(label);
  return target.off ? undefined : target.href;
}

/** The part of a whole as the two lines under a cell's bar: native and HIP-3, with their shares. */
function parts(native: number | null, hip3: number | null, total: number | null, format: (n: number | null) => string) {
  return [
    { label: "Native", value: format(native), share: formatShare(native, total) },
    { label: "HIP-3", value: format(hip3), share: formatShare(hip3, total) },
  ];
}

/** The split bar of a native / HIP-3 pair; a missing part gives no bar (an empty slot of the same height). */
const split = (native: number | null, hip3: number | null) => (native !== null && hip3 !== null ? [{ value: native, tone: "native" as const }, { value: hip3, tone: "hip3" as const }] : undefined);

/** The ribbon of the tab: how many markets, how much they trade and hold, how many are active and how many sit at their open interest cap. */
export function GlancePanel({ read }: { read: MarketsRead }) {
  const state = useMarketsPanel(read, { readAt: (data) => oldestOf(data.readAt, data.capsReadAt) });
  const data = read.data;
  const figures = useMemo(() => (data ? glance(data.rows, data.capsReadAt !== null) : null), [data]);
  const usd = (n: number | null) => formatUsdFigure(n);
  const floor = formatUsdAxis(MOVE_FLOOR_USD);

  return (
    <Panel id="perps-markets-glance" title="Perpetual markets" suffix="24h" flush skeleton="kpis" capture={{ filename: "perpetual-markets", claim: figures ? claim(figures) : undefined }} {...state}>
      {figures && (
        <Ribbon count={5}>
          <RibbonCell
            label="Tradable markets"
            value={formatCount(figures.markets.total)}
            split={split(figures.markets.native, figures.markets.hip3)}
            lines={parts(figures.markets.native, figures.markets.hip3, figures.markets.total, (n) => formatCount(n))}
          />
          <RibbonCell label="Volume" value={usd(figures.volume.total)} split={split(figures.volume.native, figures.volume.hip3)} lines={parts(figures.volume.native, figures.volume.hip3, figures.volume.total, usd)} />
          <RibbonCell
            label="Open interest"
            href={door("Open interest")}
            value={usd(figures.oi.total)}
            split={split(figures.oi.native, figures.oi.hip3)}
            lines={parts(figures.oi.native, figures.oi.hip3, figures.oi.total, usd)}
          />
          <RibbonCell
            label={`Markets, ${floor}+ volume`}
            value={formatCount(figures.active.atLeast)}
            split={[
              { value: figures.active.atLeast, tone: "native" },
              { value: figures.active.under, tone: "muted" },
            ]}
            lines={[
              { label: `${floor} or more`, value: formatCount(figures.active.atLeast), share: formatShare(figures.active.atLeast, figures.markets.total) },
              { label: `Under ${floor}`, value: formatCount(figures.active.under), share: formatShare(figures.active.under, figures.markets.total) },
            ]}
          />
          <RibbonCell
            label="At open interest cap"
            href={door("Open interest")}
            value={formatCount(figures.atCap?.total ?? null)}
            lines={
              figures.atCap
                ? [
                    { label: "Native", value: formatCount(figures.atCap.native) },
                    { label: "HIP-3", value: formatCount(figures.atCap.hip3) },
                  ]
                : undefined
            }
          />
        </Ribbon>
      )}
    </Panel>
  );
}
