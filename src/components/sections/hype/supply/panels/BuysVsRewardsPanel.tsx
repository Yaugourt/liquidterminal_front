"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, SupplyBuysVsRewards } from "@/services/hype";
import { formatCompactAxis } from "../../shared/axis";
import { BarChart, type BarSlot } from "../../shared/BarChart";
import { Fig, Figs, hypeDoor, ReadNotes } from "../../shared/bits";
import { dayText, daysBetween, hypeText, plural, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";

const HEIGHT = 230;

/** The days of the window, a day not read included. */
export function buySlots(data: SupplyBuysVsRewards) {
  const read = new Map(data.days.map((row) => [row.day, row.boughtHype]));
  return daysBetween(data.from, data.to).map((day) => ({ day, hype: read.get(day) ?? null }));
}

export function BuysVsRewardsChart({ data, height = HEIGHT }: { data: SupplyBuysVsRewards; height?: number }) {
  const days = buySlots(data);
  const { perDayHype, outsidePerDayHype } = data.rewards;
  const slots: BarSlot[] = days.map(({ day, hype }) => ({ key: day, mark: dayText(day), gap: hype === null, stacks: hype === null ? [] : [[{ value: hype, ink: "violet" }]] }));
  return (
    <BarChart
      slots={slots}
      height={height}
      label={`HYPE bought by the Assistance Fund per UTC day, ${dayText(data.from)} to ${dayText(data.to)}, beside an estimate of one day of staking rewards, ${hypeText(perDayHype)} HYPE`}
      axisText={formatCompactAxis}
      totalText={hypeText}
      levels={[{ value: perDayHype, ink: "white" }]}
      tip={(i) => {
        const { day, hype } = days[i];
        return (
          <>
            <TipTitle>{dayText(day)}</TipTitle>
            <TipLine><TipFigure label="Bought, HYPE" value={hype === null ? "not read" : hypeText(hype)} /></TipLine>
            <TipLine><TipFigure label="Rewards a day, estimate" value={hypeText(perDayHype)} /></TipLine>
            {outsidePerDayHype !== null && <TipLine><TipFigure label="of which outside the non-circulating address" value={hypeText(outsidePerDayHype)} /></TipLine>}
          </>
        );
      }}
    />
  );
}

/** Does the fund take more HYPE off the market than staking pays out? The buys of each day against one day of rewards. */
export function BuysVsRewardsPanel({ block, state }: { block: HypeBlock<SupplyBuysVsRewards> | null; state: HypePanelProps }) {
  const data = block?.data;
  const r = data?.rewards;
  const over = data && r ? data.days.filter((row) => row.boughtHype > r.perDayHype).length : 0;
  return (
    <Panel
      id="supply-buys-rewards"
      title="Does the fund buy more HYPE than staking creates?"
      {...state}
      capture={{ filename: "hype-buys-against-staking-rewards" }}
      figures={
        data && r ? (
          <Figs>
            <Fig lead label="Bought a day, average" value={hypeText(data.meanBoughtHype)} sub={`over ${plural(data.days.length, "day")} read`} />
            <Fig label="Rewards a day, estimate" value={hypeText(r.perDayHype)} sub={r.outsidePerDayHype !== null ? `${hypeText(r.outsidePerDayHype)} to circulating stake` : `at ${shareText(r.rewardYearEstimate)} a year`} />
            <Fig label="Days it bought more" value={`${over} of ${data.days.length}`} />
          </Figs>
        ) : null
      }
      legend={
        data && r ? (
          <>
            <Key ink="violet">Bought by the Assistance Fund, per UTC day</Key>
            <Key>{`Dashed line: one day of staking rewards, ${hypeText(r.perDayHype)} HYPE`}</Key>
            <Key>{`Rewards: ${hypeText(r.activeStakeHype)} staked at today's rate of ${shareText(r.rewardYearEstimate)} a year, the same for every day`}</Key>
            <Key>They are paid out of the emissions reserve</Key>
            {data.missingDays.length > 0 && <Key ink="dim" fill="gap">{`${plural(data.missingDays.length, "day")} not read`}</Key>}
            <ReadNotes block={block} />
          </>
        ) : undefined
      }
      door={hypeDoor("Buybacks")}
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {data && <RowFill height={HEIGHT}>{(height) => <BuysVsRewardsChart data={data} height={height} />}</RowFill>}
    </Panel>
  );
}
