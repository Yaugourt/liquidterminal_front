"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { Hip4MarketPage, Hip4MarketSide } from "@/services/hip4";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { WHOLE_IN_IMAGE } from "../../shared/cells";
import { PriceValue } from "../cells";
import { marketNumber } from "../labels";
import { sideName } from "../model";

const pick = (page: Hip4MarketPage) => page.outcomes;
const EXPECTED = ["hyperliquid"] as const;

/**
 * The two sides of an outcome that belongs to no question, each with its last trade. One book serves both, so a side that
 * did not trade takes one minus the other's price, and says so. Drawn while the market is live.
 */
export function SidesPanel({ read }: { read: ReadState<Hip4MarketPage> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const head = read.data?.head.data ?? null;
  const block = read.data?.outcomes ?? null;
  const row = block?.data?.rows[0] ?? null;
  const readAt = block?.readAt ?? null;
  const sides = row ? row.sides.map((side, index) => ({ side, name: sideName(row, index as 0 | 1) })) : [];
  const complement = sides.some(({ side }) => side.price.value !== null && side.price.complement);
  const columns: Array<DataTableColumn<{ side: Hip4MarketSide; name: string }>> = [
    {
      id: "side",
      header: "Side",
      width: "minmax(0,2fr)",
      cell: ({ name }) => (
        <span className="truncate" title={name}>
          {name}
        </span>
      ),
    },
    { id: "price", header: "Last price", width: "minmax(120px,1fr)", numeric: true, cell: ({ side }) => <PriceValue price={side.price} readAt={readAt} /> },
  ];

  return (
    <Panel
      id="hip4-market-sides"
      title="Sides"
      suffix="two sides of one market"
      capture={{ filename: "hip4-market-sides", claim: head ? `${marketNumber(head)} · the last trade of each side.` : undefined }}
      legend={<Legend items={[{ label: "A last price is what a trade paid, not a probability" }, ...(complement ? [{ label: "One book for both sides: a price can come from the other side" }] : [])]} />}
      skeletonSize={2}
      reserveHeight={120}
      {...state}
    >
      <div className={WHOLE_IN_IMAGE}>
        <DataTable caption="Sides of the market" columns={columns} rows={sides} rowId={({ side }) => side.coin} rowHeight={38} />
      </div>
    </Panel>
  );
}
