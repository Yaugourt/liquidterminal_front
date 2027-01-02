"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { useViewRows } from "@/components/socle/PanelView";
import type { BuybackDays, BuybackPrices, HypeBlock } from "@/services/hype";
import { MoreRows, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { EVERY_DAY_COLUMNS, everyDay } from "../columns";

/** Each full day of the fund, the newest first: what it bought and at what price, beside the prices of the day. */
export function EveryDayPanel({ block, prices, state }: { block: HypeBlock<BuybackDays> | null; prices: BuybackPrices | null; state: HypePanelProps }) {
  const [more, setMore] = useState(0);
  const shown = useViewRows(8, 30) + more;
  const rows = block?.data ? everyDay(block.data, prices) : [];
  return (
    <Panel id="buybacks-every-day" title="Every day" suffix="full UTC days" {...state} status={block?.data && rows.length === 0 ? "empty" : state.status} emptyLabel="No full day was read" capture={{ filename: "hype-buybacks-every-day" }} legend={<><Key>Place in the day: 0% is the lowest price of HYPE/USDC that day, 100% the highest</Key><ReadNotes block={block} /></>} skeletonSize={8} reserveHeight={320}>
      {rows.length > 0 && (
        <>
          <FoldTable caption="Buybacks of the fund by day, with the price paid and the prices of the day" columns={EVERY_DAY_COLUMNS} rows={rows.slice(0, shown)} rowId={(row) => row.day} />
          <MoreRows left={rows.length - shown} step={30} onMore={() => setMore((n) => n + 30)} />
        </>
      )}
    </Panel>
  );
}
