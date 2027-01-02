"use client";

import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import type { SourceId } from "@/components/socle/sources";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOverview, Ribbon as RibbonData } from "@/services/perps";
import { doorToTab } from "../../shared/labels";
import { feedWord } from "../../shared/liquidation-feed";
import { useBlockPanel } from "../../shared/useBlockPanel";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hyperliquid", "liquidterminal", "hypedexer"];
const pick = (overview: PerpsOverview) => overview.ribbon;

/** The ribbon's sentence of the Capture image: never on screen. One line, because the two rows of cells need the height. */
function claim(ribbon: RibbonData): string | undefined {
  const { total } = ribbon.volumeUsd;
  if (total === null || ribbon.markets.total === null) return undefined;
  return `Perpetuals traded ${formatUsdFigure(total)} in 24 hours across ${formatCount(ribbon.markets.total)} markets.`;
}

/** The part of a whole as the two lines under a cell's bar: native and HIP-3, with their shares. */
function nativeHip3Lines(native: number | null, hip3: number | null, shares: { native: number | null; hip3: number | null }, format: (n: number | null) => string) {
  return [
    { label: "Native", value: format(native), share: formatShare(shares.native, 1) },
    { label: "HIP-3", value: format(hip3), share: formatShare(shares.hip3, 1) },
  ];
}

/** The split bar of a native / HIP-3 pair; a missing part gives no bar (an empty slot of the same height). */
function nativeHip3Split(native: number | null, hip3: number | null) {
  return native !== null && hip3 !== null ? [{ value: native, tone: "native" as const }, { value: hip3, tone: "hip3" as const }] : undefined;
}

/** O1, "Perps at a glance": five cells, each a size of the section and the door to its tab. */
export function RibbonPanel({ read }: { read: OverviewRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.ribbon.data ?? null;
  const door = (label: string) => {
    const target = doorToTab(label);
    return target.off ? undefined : target.href;
  };
  const liquidated = block?.liquidations ? block.liquidations.long.volumeUsd + block.liquidations.short.volumeUsd : null;
  const liquidations = block?.liquidations ?? null;
  const feed = feedWord(state.reasons);
  const twap = block?.twap ?? null;
  const usd = (n: number | null) => formatUsdFigure(n);
  const count = (n: number | null) => formatCount(n);

  return (
    <Panel
      id="perps-ribbon"
      title="Perps at a glance"
      suffix="24h"
      flush
      skeleton="kpis"
      capture={{ claim: block ? claim(block) : undefined, filename: "perps-at-a-glance" }}
      {...state}
    >
      {block && (
        <Ribbon count={5}>
          <RibbonCell
            label="Volume"
            href={door("Markets")}
            value={usd(block.volumeUsd.total)}
            split={nativeHip3Split(block.volumeUsd.native, block.volumeUsd.hip3)}
            lines={nativeHip3Lines(block.volumeUsd.native, block.volumeUsd.hip3, block.volumeUsd.shares, usd)}
          />
          <RibbonCell
            label="Open interest"
            href={door("Open interest")}
            value={usd(block.oiUsd.total)}
            split={nativeHip3Split(block.oiUsd.native, block.oiUsd.hip3)}
            lines={nativeHip3Lines(block.oiUsd.native, block.oiUsd.hip3, block.oiUsd.shares, usd)}
          />
          <RibbonCell
            label="Tradable markets"
            href={door("Markets")}
            value={count(block.markets.total)}
            split={nativeHip3Split(block.markets.native, block.markets.hip3)}
            lines={nativeHip3Lines(block.markets.native, block.markets.hip3, block.markets.shares, count)}
          />
          <RibbonCell
            label="Liquidated"
            href={door("Liquidations")}
            value={usd(liquidated)}
            split={liquidations ? [{ value: liquidations.long.volumeUsd, tone: "down" }, { value: liquidations.short.volumeUsd, tone: "up" }] : undefined}
            lines={[
              ...(liquidations
                ? [
                    { label: "Longs", value: usd(liquidations.long.volumeUsd), share: formatShare(liquidations.long.share, 1) },
                    { label: "Shorts", value: usd(liquidations.short.volumeUsd), share: formatShare(liquidations.short.share, 1) },
                  ]
                : []),
              ...(feed ? [{ label: "Liquidation feed", value: feed }] : []),
            ]}
          />
          <RibbonCell
            label={twap && !twap.complete ? `TWAPs started · ${formatCount(twap.hours)}h` : "TWAPs started"}
            href={door("Order flow")}
            value={count(twap?.started ?? null)}
            lines={
              twap
                ? [
                    { label: "Errors", value: formatCount(twap.errors.n), share: formatShare(twap.errors.share, 1) },
                    { label: "Executed", value: usd(twap.executedUsd) },
                    ...((twap.refused ?? 0) > 0 ? [{ label: "Refused at start", value: formatCount(twap.refused ?? 0) }] : []),
                  ]
                : undefined
            }
          />
        </Ribbon>
      )}
    </Panel>
  );
}
