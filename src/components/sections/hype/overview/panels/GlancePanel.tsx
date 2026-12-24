"use client";

import { AlertBell } from "@/components/socle/AlertBell";
import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, HypeGlance } from "@/services/hype";
import { PartsStrip, ReadNotes, Tile, Tiles, Val } from "../../shared/bits";
import { changeText, hypeText, plural, priceText, shareText, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";

export function GlancePanel({ block, state }: { block: HypeBlock<HypeGlance> | null; state: HypePanelProps }) {
  const data = block?.data;
  return (
    <Panel id="hype-glance" title="HYPE at a glance" suffix="HYPE/USDC spot" flush {...state} bell={<AlertBell preset={{ type: "price_cross", params: { coin: "HYPE" }, label: "Alert on the price of the HYPE perp" }} />} capture={{ filename: "hype-glance" }} legend={<><Key>Market cap: price times Hyperliquid&apos;s circulating supply</Key><ReadNotes block={block} /></>} skeleton="kpis" skeletonSize={5} reserveHeight={170}>
      {data && (
        <Tiles columns={5}>
          <Tile label="Price" value={priceText(data.priceUsd)} lines={[{ label: "24 h", value: <span className={(data.change24h ?? 0) < 0 ? "text-down" : "text-up"}><Val text={changeText(data.change24h)} reason="No price 24 hours ago" /></span> }]} />
          <Tile label="Market cap" value={usdText(data.marketCapUsd)} lines={[{ label: "Circulating", value: hypeText(data.circulatingHype) }]} />
          <Tile label="Fully diluted value" value={<Val text={usdText(data.fullyDilutedUsd)} reason="Maximum supply not read" />} lines={[{ label: "Max supply", value: <Val text={hypeText(data.maxSupplyHype)} reason="Not read" /> }]} />
          <Tile
            label="Spot volume 24h"
            value={usdText(data.spotVolume24h.totalUsd)}
            bar={<PartsStrip parts={[{ value: data.spotVolume24h.usdcPairUsd, ink: "blue" }, { value: data.spotVolume24h.otherPairs.usd, ink: "dim" }]} />}
            lines={[
              { label: "USDC pair", value: <Val text={shareText(data.spotVolume24h.usdcPairShare)} reason="No volume" /> },
              { label: plural(data.spotVolume24h.otherPairs.count, "other pair"), value: <Val text={shareText(data.spotVolume24h.otherPairs.share)} reason="No volume" /> },
            ]}
          />
          <Tile
            label="Staked, HYPE"
            value={<Val text={hypeText(data.staked?.hype)} reason="The validators were not read" />}
            bar={data.staked?.shareOfTotalSupply != null ? <PartsStrip parts={[{ value: data.staked.shareOfTotalSupply, ink: "indigo" }, { value: 1 - data.staked.shareOfTotalSupply, ink: "dim" }]} /> : undefined}
            lines={[{ label: "Of total supply", value: <Val text={shareText(data.staked?.shareOfTotalSupply)} reason="Not read" /> }]}
          />
        </Tiles>
      )}
    </Panel>
  );
}
