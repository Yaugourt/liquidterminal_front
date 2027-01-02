"use client";

import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import type { HypeBlock, RevenueDaily } from "@/services/hype";
import { ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { plural } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { READING_COLUMNS } from "../columns";
import { incomeReadings, noWholeDayText } from "../trends";

/** The days that brought in the most and the least, over the whole history. */
export function BestDaysPanel({ block, state }: { block: HypeBlock<RevenueDaily> | null; state: HypePanelProps }) {
  const tables = usePanelView() === "tables";
  const data = block?.data;
  const sorted = data ? incomeReadings(data).sort((a, b) => b.usd - a.usd) : [];
  const count = tables ? 10 : 3;
  return (
    <Panel id="revenue-best-days" title="Best and worst days" suffix={sorted.length > 0 ? `of ${plural(sorted.length, "day")}` : undefined} {...state} status={data && sorted.length === 0 ? "empty" : state.status} emptyLabel={(data && noWholeDayText(data)) ?? undefined} capture={{ filename: "hype-best-and-worst-days" }} legend={<><Key>Without the reserve payments. Range of BTC: highest over lowest price of the day</Key><ReadNotes block={block} income /></>} skeletonSize={6} reserveHeight={280}>
      {sorted.length > 0 && (
        <div className={tables ? "grid gap-x-10 gap-y-6 min-[901px]:grid-cols-2" : "grid gap-y-5"}>
          <FoldTable caption="The days with the highest income" columns={READING_COLUMNS("Highest income")} rows={sorted.slice(0, count)} rowId={(row) => row.day} />
          <FoldTable caption="The days with the lowest income" columns={READING_COLUMNS("Lowest income")} rows={sorted.slice(-count).reverse()} rowId={(row) => row.day} />
        </div>
      )}
    </Panel>
  );
}
