"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, SupplyGenesis } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { countText, hypeText, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { GENESIS_COLUMNS, genesisRows } from "../columns";

export function GenesisPanel({ block, state }: { block: HypeBlock<SupplyGenesis> | null; state: HypePanelProps }) {
  const d = block?.data;
  return (
    <Panel
      id="supply-genesis"
      title="Genesis"
      suffix="balances at launch"
      {...state}
      capture={{ filename: "hype-genesis" }}
      figures={
        d ? (
          <Figs>
            <Fig lead label="Launch addresses" value={countText(d.recipients)} sub="with a balance at launch" />
            <Fig label={`The ${d.largest.length} largest`} value={shareText(d.largestTotal.shareOfMax)} sub={`${hypeText(d.largestTotal.hype)} HYPE`} />
          </Figs>
        ) : null
      }
      legend={<><Key>Balances at launch, not what these addresses hold today</Key><ReadNotes block={block} /></>}
      skeletonSize={10}
      reserveHeight={360}
    >
      {d && <FoldTable caption="Largest balances at launch" columns={GENESIS_COLUMNS} rows={genesisRows(d)} rowId={(row) => row.id} fill />}
    </Panel>
  );
}
