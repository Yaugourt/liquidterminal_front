"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, HypeSupplyParts } from "@/services/hype";
import { hypeDoor, PartsStrip, ReadNotes } from "../../shared/bits";
import { FoldTable, RowName, type FoldColumn } from "../../shared/FoldTable";
import { hypeText, shareText } from "../../shared/format";
import { Key, Swatch } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { PART } from "../model";

type Part = HypeSupplyParts["parts"][number];
export const PART_COLUMNS: readonly FoldColumn<Part>[] = [
  { id: "part", header: "Part", width: "minmax(0,1fr)", cell: (row) => <RowName mark={<Swatch ink={PART[row.key].ink} />}>{PART[row.key].label}</RowName> },
  { id: "hype", header: "HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.hype) },
  { id: "share", header: "Of max", width: "auto", numeric: true, phone: true, cell: (row) => shareText(row.shareOfMax) },
];

export function SupplyPartsPanel({ block, state }: { block: HypeBlock<HypeSupplyParts> | null; state: HypePanelProps }) {
  const data = block?.data;
  return (
    <Panel id="hype-supply-parts" title="Supply" suffix="parts of the maximum" {...state} capture={{ filename: "hype-supply-parts" }} legend={<><Key>Circulating is Hyperliquid&apos;s own figure</Key><ReadNotes block={block} /></>} door={hypeDoor("Supply")} skeletonSize={6} reserveHeight={300}>
      {data && (
        <div className="flex flex-1 flex-col gap-y-5">
          <PartsStrip tall parts={data.parts.map((part) => ({ value: part.shareOfMax, ink: PART[part.key].ink }))} />
          <FoldTable caption="Parts of the maximum supply" columns={PART_COLUMNS.filter((column) => column.id !== "hype")} rows={data.parts} rowId={(row) => row.key} rowHeight={38} fill />
        </div>
      )}
    </Panel>
  );
}
