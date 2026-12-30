"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { useViewRows } from "@/components/socle/PanelView";
import type { HypeBlock, HypePrice } from "@/services/hype";
import { MoreRows, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { dayText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { DAY_COLUMNS } from "../columns";
import { priceDays } from "../trends";

/** Every full day of HYPE, the newest first. */
export function DayTablePanel({ block, state }: { block: HypeBlock<HypePrice> | null; state: HypePanelProps }) {
  const [more, setMore] = useState(0);
  const shown = useViewRows(8, 30) + more;
  const data = block?.data;
  const rows = data ? priceDays(data).reverse() : [];
  return (
    <Panel id="hype-days" title="Day by day" suffix="HYPE/USDC spot, UTC days" {...state} capture={{ filename: "hype-day-by-day" }} legend={<>{data && <Key>{`Full days only, to ${dayText(data.lastFullDay)}. Changes: close to close`}</Key>}<ReadNotes block={block} /></>} skeletonSize={8} reserveHeight={340}>
      {data && (
        <>
          <FoldTable caption="HYPE by day: close, change, range and volume" columns={DAY_COLUMNS} rows={rows.slice(0, shown)} rowId={(row) => row.day} />
          <MoreRows left={rows.length - shown} step={30} onMore={() => setMore((n) => n + 30)} />
        </>
      )}
    </Panel>
  );
}
