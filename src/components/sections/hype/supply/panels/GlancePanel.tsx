"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, SupplyGlance } from "@/services/hype";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { PartsStrip, ReadNotes, Tile, Tiles, Val } from "../../shared/bits";
import { hypeText, shareText } from "../../shared/format";
import { Key, type InkId } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";

const strip = (share: number, ink: InkId) => <PartsStrip parts={[{ value: share, ink }, { value: 1 - share, ink: "dim" }]} />;

export function GlancePanel({ block, state }: { block: HypeBlock<SupplyGlance> | null; state: HypePanelProps }) {
  const d = block?.data;
  return (
    <Panel
      id="supply-glance"
      title="Supply at a glance"
      suffix="HYPE"
      flush
      {...state}
      capture={{ filename: "hype-supply-glance" }}
      figures={
        d ? (
          <div>
            <span className="text-[12px] leading-4 text-text-secondary">Circulating supply</span>
            <b className="mono block text-[40px] font-medium leading-[48px] tracking-[-0.03em] max-[760px]:text-[34px] max-[760px]:leading-[42px]">{hypeText(d.circulatingHype)}</b>
            <small className="block text-[12px] leading-4 text-text-secondary">{shareText(d.circulatingShareOfMax)} of max supply, by Hyperliquid&apos;s own count</small>
          </div>
        ) : null
      }
      legend={<><Key>System address: HYPE that moved to the HyperEVM, inside the circulating supply</Key><ReadNotes block={block} /></>}
      skeleton="kpis"
      skeletonSize={5}
      reserveHeight={150}
    >
      {d && (
        <Tiles columns={5}>
          <Tile label="Total supply" value={hypeText(d.totalHype)} bar={strip(d.totalShareOfMax, "grey")} lines={[{ label: "Of max supply", value: shareText(d.totalShareOfMax) }]} />
          <Tile label="Max supply" value={hypeText(d.maxHype)} lines={[]} />
          <Tile label="Emissions reserve" value={hypeText(d.emissionsReserveHype)} bar={strip(d.emissionsReserveShareOfMax, "indigo")} lines={[{ label: "Of max supply", value: shareText(d.emissionsReserveShareOfMax) }]} />
          <Tile label="Removed from max supply" value={hypeText(d.removedFromMaxHype)} lines={[{ label: "Of max supply", value: shareText(d.removedShareOfMax) }]} />
          <Tile label="At the system address" value={d.systemAddress ? hypeText(d.systemAddress.hype) : <NoData reason="The system address was not read" />} bar={d.systemAddress?.shareOfCirculating != null ? strip(d.systemAddress.shareOfCirculating, "blue") : undefined} lines={d.systemAddress ? [{ label: "Of circulating", value: <Val text={shareText(d.systemAddress.shareOfCirculating)} reason="Not read" /> }] : []} />
        </Tiles>
      )}
    </Panel>
  );
}
