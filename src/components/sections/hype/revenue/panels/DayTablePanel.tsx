"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { useViewRows } from "@/components/socle/PanelView";
import type { HypeBlock, OriginMeta, RevenueDaily } from "@/services/hype";
import { MoreRows, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { dayYearText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { dayColumns } from "../columns";
import { dailyRows, feesStart } from "../model";

/** Every day of the income by origin, the newest first. */
export function DayTablePanel({ block, origins, state }: { block: HypeBlock<RevenueDaily> | null; origins: readonly OriginMeta[]; state: HypePanelProps }) {
  const [more, setMore] = useState(0);
  const shown = useViewRows(8, 30) + more;
  const data = block?.data;
  const start = feesStart(origins);
  const rows = data ? dailyRows(data, "all", start).reverse() : [];
  return (
    <Panel id="revenue-days" title="Day by day" suffix="income by origin, UTC days" {...state} capture={{ filename: "hype-income-day-by-day" }} legend={<>{start && <Key>{`From ${dayYearText(start)}, the first day the fees are known`}</Key>}<Key>Est.: worked out, not counted</Key><ReadNotes block={block} income /></>} skeletonSize={8} reserveHeight={340}>
      {data && (
        <>
          <FoldTable caption="Income of the protocol by day and by origin" columns={dayColumns(rows)} rows={rows.slice(0, shown)} rowId={(row) => row.day} />
          <MoreRows left={rows.length - shown} step={30} onMore={() => setMore((n) => n + 30)} />
        </>
      )}
    </Panel>
  );
}
