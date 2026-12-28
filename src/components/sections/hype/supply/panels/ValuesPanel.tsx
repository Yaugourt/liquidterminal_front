"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, SupplyValues } from "@/services/hype";
import { hypeDoor, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { priceText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { VALUE_COLUMNS } from "../columns";

export function ValuesPanel({ block, state }: { block: HypeBlock<SupplyValues> | null; state: HypePanelProps }) {
  const data = block?.data;
  return (
    <Panel id="supply-values" title="Supply and value" suffix="in dollars" {...state} capture={{ filename: "hype-supply-value" }} legend={<>{data && <Key>{`At ${priceText(data.priceUsd)}, the price of the reading`}</Key>}<Key>The lines overlap and do not add up</Key><ReadNotes block={block} /></>} door={hypeDoor("Overview")} skeletonSize={6} reserveHeight={260}>
      {data && <FoldTable caption="Value of each part of the supply" columns={VALUE_COLUMNS} rows={data.rows} rowId={(row) => row.key} rowHeight={38} />}
    </Panel>
  );
}
