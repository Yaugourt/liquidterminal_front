"use client";

import { Panel } from "@/components/socle/Panel";
import type { BuybacksShareOfVolume, HypeBlock } from "@/services/hype";
import { Fig, Figs, ReadNotes, sectionDoor } from "../../shared/bits";
import { dayText, hypeText, plural, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { ShareBars } from "./ShareBars";

/** How big a buyer is the fund? What it buys each day over the HYPE that changes hands on HYPE/USDC. */
export function ShareOfVolumePanel({ block, state }: { block: HypeBlock<BuybacksShareOfVolume> | null; state: HypePanelProps }) {
  const data = block?.data;
  const gone = data?.daysLeftOut.length ?? 0;
  return (
    <Panel
      id="buybacks-share-of-volume"
      title="Share of the HYPE volume"
      suffix={data ? `HYPE/USDC spot, ${plural(data.totals.days, "full day")}` : undefined}
      {...state}
      capture={{ filename: "hype-buybacks-share-of-volume" }}
      figures={
        data ? (
          <Figs>
            <Fig lead label="Bought by the fund" value={shareText(data.totals.share)} sub={`${hypeText(data.totals.boughtHype)} of ${hypeText(data.totals.volumeHype)} HYPE traded`} />
            <Fig label="Median day" value={shareText(data.medianShare)} sub="half the days are under" />
            <Fig label="Highest day" value={shareText(data.highest.share)} sub={dayText(data.highest.day)} />
            <Fig label="Lowest day" value={shareText(data.lowest.share)} sub={dayText(data.lowest.day)} />
          </Figs>
        ) : null
      }
      legend={
        data && (
          <>
            <Key ink="violet">HYPE the fund bought, over the HYPE traded that UTC day</Key>
            {gone > 0 && <Key ink="dim" fill="gap">{`${plural(gone, "day")} not known: the purchases or the volume were not read`}</Key>}
            <Key>Volume of HYPE/USDC spot only: perps and the other HYPE pairs are not in it</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={sectionDoor("spot")}
      skeleton="block"
      reserveHeight={220}
    >
      {data && <ShareBars data={data} height={220} />}
    </Panel>
  );
}
