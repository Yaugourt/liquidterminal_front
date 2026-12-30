"use client";

import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import type { HypeBlock, RevenueRecipients } from "@/services/hype";
import { hypeDoor, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { dayText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RECIPIENT_COLUMNS, RECIPIENT_WIDE_COLUMNS } from "../columns";

export function RecipientsPanel({ block, state }: { block: HypeBlock<RevenueRecipients> | null; state: HypePanelProps }) {
  const d = block?.data;
  const wide = usePanelView() === "tables";
  return (
    <Panel id="revenue-recipients" title="Who receives" suffix={d ? `${dayText(d.from)} to ${dayText(d.to)}` : undefined} {...state} capture={{ filename: "hype-income-recipients" }} legend={<>{d && <Key>{`${d.daysRead} of ${d.daysExpected} days read`}</Key>}{!wide && <Key>Est.: HYPE at the close of each day</Key>}<Key>Not published: no source gives the amount</Key><ReadNotes block={block} /></>} door={hypeDoor("Buybacks")} skeletonSize={4} reserveHeight={200}>
      {d && <FoldTable caption="Who receives the income of the protocol" columns={wide ? RECIPIENT_WIDE_COLUMNS : RECIPIENT_COLUMNS} rows={d.rows} rowId={(row) => row.key} rowHeight={wide ? 32 : 38} fill />}
    </Panel>
  );
}
