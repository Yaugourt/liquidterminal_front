"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, HypeHoldersCount } from "@/services/hype";
import { Fig, Figs, hypeDoor, ReadNotes } from "../../shared/bits";
import { countText, hypeText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";

export function HoldersPanel({ block, state }: { block: HypeBlock<HypeHoldersCount> | null; state: HypePanelProps }) {
  const data = block?.data;
  return (
    <Panel id="hype-holders" title="Holders" suffix="spot plus staked" {...state} capture={{ filename: "hype-holders" }} legend={<><Key>List of a public block explorer</Key><ReadNotes block={block} /></>} door={hypeDoor("Supply")} reserveHeight={100}>
      {data && (
        <Figs>
          <Fig lead label="Addresses with HYPE" value={countText(data.holders)} sub="an address is not a person" />
          <Fig label="They hold, HYPE" value={hypeText(data.heldHype)} sub="without the emissions reserve" />
        </Figs>
      )}
    </Panel>
  );
}
