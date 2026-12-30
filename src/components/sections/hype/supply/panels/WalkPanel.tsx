"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, SupplyWalk } from "@/services/hype";
import { ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { hypeText, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowsChart } from "../../shared/RowsChart";
import { Twin, useTwinPart } from "../../shared/Twin";
import { WALK_COLUMNS, WalkBar } from "../columns";
import { STEP, TITLE, walkSteps } from "../model";

/** The walk as bars: what is taken from the maximum starts where the step before it ended. */
export function WalkChart({ data }: { data: SupplyWalk }) {
  const steps = walkSteps(data);
  return (
    <RowsChart
      label="From the maximum supply of HYPE to the circulating supply, each part drawn where it is taken"
      max={1}
      rowHeight={38}
      rows={steps.map((step) => ({ id: step.key, label: STEP[step.key].label, strong: step.sign !== "minus", from: step.from, bars: [[{ value: step.to - step.from, ink: STEP[step.key].ink }]], values: [`${step.sign === "minus" ? "-" : ""}${hypeText(step.hype)}`] }))}
      tip={(i) => (
        <>
          <TipTitle>{STEP[steps[i].key].label}</TipTitle>
          <TipLine><TipFigure label="HYPE" value={hypeText(steps[i].hype)} /><TipFigure label="Of max" value={shareText(steps[i].shareOfMax)} /></TipLine>
          {steps[i].sign === "minus" && <TipLine><TipFigure label="Left after it" value={hypeText(steps[i].left)} /></TipLine>}
        </>
      )}
    />
  );
}

export function WalkPanel({ block, state }: { block: HypeBlock<SupplyWalk> | null; state: HypePanelProps }) {
  const part = useTwinPart("table");
  const data = block?.data;
  return (
    <Panel id="supply-walk" title={TITLE.walk[part]} suffix="HYPE" {...state} capture={{ filename: "hype-supply-walk" }} legend={<><Key>Ends on Hyperliquid&apos;s own circulating figure</Key><Key>No bar under 0.1% of the maximum</Key><ReadNotes block={block} /></>} skeletonSize={9} reserveHeight={380}>
      {data && <Twin part={part} chart={<WalkChart data={data} />} table={<FoldTable caption="From the maximum supply to the circulating supply" columns={WALK_COLUMNS} rows={walkSteps(data)} rowId={(row) => row.key} rowHeight={38} under={(row) => <WalkBar row={row} />} />} />}
    </Panel>
  );
}
