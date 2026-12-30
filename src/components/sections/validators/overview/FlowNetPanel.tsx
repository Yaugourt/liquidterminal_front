"use client";

import { LineChart } from "@/components/socle/charts/LineChart";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useStakingFlows, type FlowWindow } from "@/services/validators";
import { useReadState } from "../../perpetuals/shared/read";
import { Fig, Figs, FLOWS_DOOR, ReadNotes } from "../shared/bits";
import { amountAxis, dayText, hypeText, newcomerText, plural, scopeLine, scopeText, signedHypeText, spanText } from "../shared/format";
import { Key } from "../shared/ink";
import { panelOf } from "../shared/panel";
import { netBySlot } from "./charts-model";

const HEIGHT = 160;

function NetLine({ of, height }: { of: FlowWindow; height: number }) {
  const slots = netBySlot(of);
  const marks = slots.map((slot, index) => ({ index, label: dayText(slot.at) })).filter((_, index) => (slots.length - 1 - index) % 7 === 0);
  const axis = amountAxis([0, ...slots.map((slot) => slot.total)]);
  const said = (index: number) => `${dayText(slots[index].at)}${slots[index].partial ? ", part of a day" : ""}: ${signedHypeText(slots[index].net) || "0"} HYPE that day, ${signedHypeText(slots[index].total) || "0"} since the start`;
  return (
    <LineChart
      values={slots.map((slot) => slot.total)}
      marks={marks}
      formatValue={(value) => axis(value)}
      height={height}
      gutter={48}
      label="Delegated less undelegated by the addresses read, added up day after day"
      describe={said}
      tip={(index) => (
        <>
          <TipTitle>{`${dayText(slots[index].at)}${slots[index].partial ? ", part of a day" : ""}`}</TipTitle>
          <TipLine>
            <TipFigure label="That day" value={signedHypeText(slots[index].net)} />
            <TipFigure label="Since the start" value={signedHypeText(slots[index].total)} />
          </TipLine>
        </>
      )}
    />
  );
}

/**
 * Are the largest stakers undelegating? The read is the one of the Flows tab, at its pace: the panel is mounted only while
 * the charts are on screen, and asks for nothing once they are put away.
 */
export function FlowNetPanel() {
  const hook = useStakingFlows();
  const read = useReadState(hook);
  const { block, state } = panelOf(read, read.data?.windows);
  const d = block?.data ?? null;
  const month = d?.windows.month ?? null;
  return (
    <Panel
      id="validators-net-delegation"
      title="Are the largest stakers undelegating?"
      suffix={d ? `${scopeText(d.scope)}, 30 days` : undefined}
      {...state}
      reserveHeight={HEIGHT}
      door={FLOWS_DOOR}
      figures={
        month && (
          <Figs>
            <Fig label="Delegated" value={hypeText(month.delegated.hype)} sub={plural(month.delegated.addresses, "address", "addresses")} />
            <Fig label="Undelegated" value={hypeText(month.undelegated.hype)} sub={plural(month.undelegated.addresses, "address", "addresses")} />
            <Fig label="Delegated less undelegated" value={signedHypeText(month.netHype)} sub="HYPE, moves left out" />
          </Figs>
        )
      }
      legend={
        d &&
        month && (
          <>
            <Key>{`HYPE delegated less HYPE undelegated, added up day after day from ${dayText(month.from)}. Below zero, more was undelegated`}</Key>
            <Key>An undelegation is not yet out of staking: a withdrawal is a second step</Key>
            <Key>{`${spanText(month.from, month.to)}. ${scopeLine(d.scope)}, not every staker. ${newcomerText(d.scope)}`}</Key>
            {month.cutAddresses > 0 && <Key>{`The history of ${plural(month.cutAddresses, "address", "addresses")} does not reach the start of the window: its first days are missing`}</Key>}
            <ReadNotes block={block && { ...block, reasons: block.reasons.filter((code) => code !== "VALIDATORS_HISTORY_CUT") }} />
          </>
        )
      }
    >
      {month && <div className="flex min-h-0 flex-1 flex-col"><ChartFill height={HEIGHT}>{(height) => <NetLine of={month} height={height} />}</ChartFill></div>}
    </Panel>
  );
}
