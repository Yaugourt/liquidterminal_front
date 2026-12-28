"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, SupplyWalk } from "@/services/hype";
import { ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { WALK_COLUMNS, WalkBar } from "../columns";
import { walkSteps } from "../model";

export function WalkPanel({ block, state }: { block: HypeBlock<SupplyWalk> | null; state: HypePanelProps }) {
  const data = block?.data;
  return (
    <Panel id="supply-walk" title="From maximum to circulating" suffix="HYPE" {...state} capture={{ filename: "hype-supply-walk" }} legend={<><Key>Ends on Hyperliquid&apos;s own circulating figure</Key><Key>No bar under 0.1% of the maximum</Key><ReadNotes block={block} /></>} skeletonSize={9} reserveHeight={380}>
      {data && <FoldTable caption="From the maximum supply to the circulating supply" columns={WALK_COLUMNS} rows={walkSteps(data)} rowId={(row) => row.key} rowHeight={38} under={(row) => <WalkBar row={row} />} />}
    </Panel>
  );
}
