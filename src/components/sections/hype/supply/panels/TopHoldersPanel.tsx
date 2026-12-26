"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, SupplyTopHolders } from "@/services/hype";
import { ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { holderBarColumns } from "../columns";

export function TopHoldersPanel({ block, state }: { block: HypeBlock<SupplyTopHolders> | null; state: HypePanelProps }) {
  const d = block?.data;
  return (
    <Panel id="supply-top-holders" title="Largest holders" suffix={d ? `top ${d.rows.length}` : undefined} {...state} capture={{ filename: "hype-largest-holders" }} legend={<><Key>Spot plus staked, by address, from a public block explorer</Key><ReadNotes block={block} /></>} skeletonSize={10} reserveHeight={400}>
      {d && <FoldTable caption="Largest holders of HYPE" columns={holderBarColumns(Math.max(1, ...d.rows.map((row) => row.hype)))} rows={d.rows} rowId={(row) => row.address} rowHeight={38} />}
    </Panel>
  );
}
