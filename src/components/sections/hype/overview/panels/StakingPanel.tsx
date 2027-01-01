"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, Staking } from "@/services/hype";
import { Fig, Figs, PartsBar, ReadNotes, sectionDoor, Val } from "../../shared/bits";
import { shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";

export function StakingPanel({ block, state }: { block: HypeBlock<Staking> | null; state: HypePanelProps }) {
  const data = block?.data;
  const v = data?.validators;
  return (
    <Panel
      id="hype-staking"
      title="Staking"
      suffix="validators"
      {...state}
      capture={{ filename: "hype-staking" }}
      figures={
        data && v ? (
          <Figs>
            <Fig lead label="Active validators" value={v.active} sub={`of ${v.total}, ${v.jailed} jailed, ${v.inactive} inactive`} />
            <Fig label="Reward a year, estimate" value={<Val text={shareText(data.rewardYearEstimate)} reason="Hyperliquid gives no rate" />} sub="by Hyperliquid, before the commission" />
          </Figs>
        ) : null
      }
      legend={<><Key>Top 5: share of the stake of the active validators</Key><ReadNotes block={block} /></>}
      door={sectionDoor("validators")}
      reserveHeight={60}
    >
      {data?.top5ShareOfActiveStake != null && (
        <PartsBar left={<><b className="mono mr-1 font-medium text-text-primary">{shareText(data.top5ShareOfActiveStake)}</b> of active stake in the top 5</>} right={<>others <b className="mono mr-1 font-medium text-text-primary">{shareText(1 - data.top5ShareOfActiveStake)}</b></>} share={data.top5ShareOfActiveStake} ink="indigo" />
      )}
    </Panel>
  );
}
