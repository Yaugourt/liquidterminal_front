"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { useTradersLeaderboard, type FileWindow, type LeaderboardRow, type LeaderboardTable, type TradersLeaderboard } from "@/services/traders";
import { useReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { WINDOW_SHORT } from "../../shared/labels";
import { DEFAULT_QUERY } from "../model";
import { leaderboardColumns } from "./LeaderboardPanel";

const pick = (answer: TradersLeaderboard) => answer.table;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: LeaderboardTable) => data.rows.length === 0;
export const LOSSES_ROWS = 10;
/** Kept when the panel is narrow: who, and how much. */
const KEPT = ["rank", "address", "result"] as const;

/**
 * The other end of the ranking: the largest losses of the same window, beside a page that opens on the largest gains. The
 * listed accounts only: the data source ranks from the largest down and gives no losses. One read of our own API, from
 * the copy of the file it already holds.
 */
export function LossesPanel({ window }: { window: FileWindow }) {
  const query = useMemo(() => ({ ...DEFAULT_QUERY, window, sort: "losses" as const, limit: LOSSES_ROWS }), [window]);
  const phone = useIsPhone();
  const read = useReadState(useTradersLeaderboard(query));
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const table = read.data?.table.data ?? null;
  const columns: DataTableColumn<LeaderboardRow>[] = table ? leaderboardColumns(table, phone) : [];
  return (
    <Panel
      id="traders-largest-losses"
      title="The other end: the largest losses"
      suffix={`listed accounts, ${WINDOW_SHORT[window]}`}
      capture={{ filename: "traders-largest-losses" }}
      legend={<Legend items={[{ label: "Result: PnL of the window in Hyperliquid's ranking file" }, { label: "Follows the window of the leaderboard" }]} />}
      emptyLabel="No listed account lost in this window"
      skeletonSize={LOSSES_ROWS}
      reserveHeight={360}
      {...state}
    >
      {table && <DataTable caption={`Largest losses of the listed accounts, ${WINDOW_SHORT[window]}`} columns={columns} rows={table.rows.slice(0, LOSSES_ROWS)} rowId={(row) => row.address} rowHeight={32} phoneColumns={KEPT} />}
    </Panel>
  );
}
