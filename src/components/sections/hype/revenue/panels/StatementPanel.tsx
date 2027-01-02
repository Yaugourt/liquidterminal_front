"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, RevenueStatement } from "@/services/hype";
import { useMinWidth } from "../../../perpetuals/shared/useMinWidth";
import { ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { dayText, dayYearText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { statementColumns, statementRows } from "../columns";

export function StatementPanel({ block, state }: { block: HypeBlock<RevenueStatement> | null; state: HypePanelProps }) {
  const d = block?.data;
  // Under 1181 px the basis and the first day of each origin leave the table: its figures keep their room.
  const wide = useMinWidth(1181);
  const all = d?.windows.find((window) => window.key === "all");
  return (
    <Panel id="revenue-statement" title="Income statement" suffix={all ? `to ${dayText(all.to)}` : undefined} {...state} capture={{ filename: "hype-income-statement" }} legend={<><Key ink="blue" fill="estimated">Hatched: estimated</Key>{all && <Key>{`All: since ${dayYearText(all.from)}, each origin from its own first day`}</Key>}<ReadNotes block={block} income /></>} skeletonSize={9} reserveHeight={380}>
      {d && <FoldTable caption="Protocol income by origin and window" columns={statementColumns(d, ["lastFullDay", "7d", "30d", "52w", "all"], "30d", wide)} rows={statementRows(d)} rowId={(row) => row.id} rowHeight={38} />}
    </Panel>
  );
}
