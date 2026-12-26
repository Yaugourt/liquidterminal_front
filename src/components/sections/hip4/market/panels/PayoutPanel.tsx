"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { Hip4MarketPage, Hip4SettledRow } from "@/services/hip4";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { WHOLE_IN_IMAGE } from "../../shared/cells";
import { hip4Door } from "../../shared/doors";
import { marketNumber, payoutText, resultWord } from "../labels";

const pick = (page: Hip4MarketPage) => page.result;
const EXPECTED = ["hyperliquid"] as const;

interface SideRow {
  key: string;
  side: string;
  pays: number;
}

const name = (row: Hip4SettledRow) => row.outcomeName ?? `Outcome ${row.outcomeId}`;

/**
 * What each side of a settled market pays, in USDC a contract: the first side pays the settled fraction, the second the
 * rest of 1. A question lists one line per outcome.
 */
export function PayoutPanel({ read }: { read: ReadState<Hip4MarketPage> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const rows = read.data?.result.data?.rows ?? [];
  const head = read.data?.head.data ?? null;
  const question = head?.kind === "question";

  const sides: SideRow[] = !question && rows.length > 0 ? [
    { key: "first", side: "First side", pays: rows[0].result.fraction },
    { key: "second", side: "Second side", pays: 1 - rows[0].result.fraction },
  ] : [];
  const sideColumns: Array<DataTableColumn<SideRow>> = [
    { id: "side", header: "Side", width: "minmax(0,2fr)", cell: (row) => row.side },
    { id: "pays", header: "Pays, USDC a contract", width: "minmax(160px,1fr)", numeric: true, cell: (row) => payoutText(row.pays) },
  ];
  const outcomeColumns: Array<DataTableColumn<Hip4SettledRow>> = [
    {
      id: "outcome",
      header: "Outcome",
      width: "minmax(0,2fr)",
      cell: (row) => (
        <span className="truncate" title={name(row)}>
          {name(row)}
        </span>
      ),
    },
    { id: "result", header: "Result", width: "minmax(48px,0.6fr)", cell: (row) => resultWord(row.result) },
    { id: "yes", header: "Yes pays", width: "minmax(64px,0.6fr)", numeric: true, cell: (row) => payoutText(row.result.fraction) },
    { id: "no", header: "No pays", width: "minmax(64px,0.6fr)", numeric: true, cell: (row) => payoutText(1 - row.result.fraction) },
  ];

  return (
    <Panel
      id="hip4-market-payout"
      title="What each side pays"
      suffix={question ? "USDC a contract" : undefined}
      capture={{ filename: "hip4-market-payout", claim: head ? `${marketNumber(head)} · what each side pays at settlement.` : undefined }}
      legend={<Legend items={[{ label: "USDC for each contract held at settlement" }, ...(question ? [] : [{ label: "The side names are not kept after settlement" }])]} />}
      door={hip4Door("Settled")}
      skeletonSize={2}
      reserveHeight={120}
      {...state}
    >
      <div className={WHOLE_IN_IMAGE}>
        {question ? (
          <DataTable caption="What each outcome's sides pay" columns={outcomeColumns} rows={rows} rowId={(row) => String(row.outcomeId)} pageSize={20} />
        ) : (
          <DataTable caption="What each side pays" columns={sideColumns} rows={sides} rowId={(row) => row.key} />
        )}
      </div>
    </Panel>
  );
}
