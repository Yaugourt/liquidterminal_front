"use client";

import { Panel } from "@/components/socle/Panel";
import type { BuybacksShareOfVolume, HypeBlock } from "@/services/hype";
import { Fig, Figs, ReadNotes, sectionDoor } from "../../shared/bits";
import { dayText, hypeText, plural, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { ShareBars } from "./ShareBars";

/** How big a buyer is the fund? What it buys each day over the HYPE that changes hands on HYPE/USDC. */
export function ShareOfVolumePanel({ block, state }: { block: HypeBlock<BuybacksShareOfVolume> | null; state: HypePanelProps }) {
  const data = block?.data;
  const gone = data?.daysLeftOut.length ?? 0;
  return (
    <Panel
      id="buybacks-share-of-volume"
      title="How big a buyer is the fund?"
      suffix="share of the HYPE volume"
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
            <Key>{`HYPE/USDC spot only, ${plural(data.totals.days, "full day")}: perps and the other HYPE pairs are not in it`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={sectionDoor("spot")}
      skeleton="block"
      reserveHeight={240}
    >
      {data && <RowFill height={240}>{(height) => <ShareBars data={data} height={height} />}</RowFill>}
    </Panel>
  );
}
