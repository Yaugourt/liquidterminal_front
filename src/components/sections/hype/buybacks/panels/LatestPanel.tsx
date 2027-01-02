"use client";

import { Panel } from "@/components/socle/Panel";
import type { BuybackLatest, HypeBlock } from "@/services/hype";
import { ReadNotes } from "../../shared/bits";
import { FoldTable, type FoldColumn } from "../../shared/FoldTable";
import { dayText, hypeText, priceText, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";

type Fill = BuybackLatest["fills"][number] & { id: string };
const COLUMNS: readonly FoldColumn<Fill>[] = [
  { id: "at", header: "Time, UTC", width: "minmax(0,1fr)", cell: (row) => <span className="mono whitespace-nowrap">{dayText(row.at)} {new Date(row.at).toISOString().slice(11, 19)}</span> },
  { id: "hype", header: "Size, HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.hype) },
  { id: "price", header: "Price", width: "auto", numeric: true, cell: (row) => priceText(row.priceUsd) },
  { id: "usd", header: "Value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
];

export function LatestPanel({ block, state }: { block: HypeBlock<BuybackLatest> | null; state: HypePanelProps }) {
  // Two executions of one order can share their time, size and price: the place in the list tells them apart.
  const rows = (block?.data?.fills ?? []).slice(0, 8).map((fill, i) => ({ ...fill, id: `${fill.at}-${i}` }));
  const empty = block?.data && rows.length === 0;
  return (
    <Panel id="buybacks-latest" title="Latest executions" suffix="newest first" {...state} status={empty ? "empty" : state.status} emptyLabel="No execution in the day in progress" capture={{ filename: "hype-latest-buybacks" }} legend={<><Key>Purchases only</Key><ReadNotes block={block} /></>} skeletonSize={8} reserveHeight={300}>
      {block?.data && <FoldTable caption="Latest executions of the fund" columns={COLUMNS} rows={rows} rowId={(row) => row.id} />}
    </Panel>
  );
}
