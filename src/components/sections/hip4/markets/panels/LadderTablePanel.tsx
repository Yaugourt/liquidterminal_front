"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Markets, Hip4MarketsOdds } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { WHOLE_IN_IMAGE } from "../../shared/cells";
import { deployerLabel } from "../../shared/DeployerName";
import { closesText, contractsText, REASON } from "../../shared/labels";
import { ladderRows, type LadderRow } from "../charts-model";
import { assetText, betweenText } from "../odds";
import type { Hip4MarketsTabRead } from "../read";

const pick = (answer: Hip4Markets) => answer.odds;
const isEmpty = (data: Hip4MarketsOdds) => data.rows.length === 0;
const EXPECTED = ["hyperliquid"] as const;
const NO_EVEN = "The strikes that agree do not reach even odds";

const contracts = (row: LadderRow) => (row.contracts === null ? null : contractsText(row.contracts));

/**
 * A phone has no room for the deployer beside the asset, nor for a closing year: the deployer is then a line of the row's
 * fold, and the dates, all within weeks of the read, are written without the year.
 */
const columns = (readAt: number | null, phone: boolean): Array<DataTableColumn<LadderRow>> => [
  {
    id: "ladder",
    header: "Ladder",
    width: phone ? "minmax(76px,1fr)" : "minmax(110px,1.4fr)",
    cell: (row) => (
      <span className="truncate">
        <span className="font-medium">{assetText(row.asset)}</span>
        {!phone && <span className="ml-2 text-text-secondary">{deployerLabel(row.deployer)}</span>}
      </span>
    ),
    sortValue: (row) => assetText(row.asset),
  },
  ...(phone ? [{ id: "deployer", header: "Deployer", width: "auto", foldOnly: true, cell: (row: LadderRow) => deployerLabel(row.deployer) }] : []),
  { id: "closes", header: "Closes, UTC", width: phone ? "minmax(96px,1fr)" : "minmax(132px,1fr)", numeric: true, cell: (row) => closesText(row.closesAt, phone ? null : readAt), sortValue: (row) => row.closesAt, firstDirection: "asc" },
  { id: "even", header: "Even odds", width: "minmax(84px,1fr)", numeric: true, absent: NO_EVEN, cell: (row) => (row.even === null ? null : betweenText(row.even)) },
  { id: "contracts", header: "Contracts, 24h", width: "minmax(100px,0.8fr)", numeric: true, absent: REASON.contracts, cell: contracts, sortValue: (row) => row.contracts },
];

/**
 * Every "above X at T?" ladder on one line: when it closes, the price its quotes give even odds, and what traded on it.
 * The odds chart draws one of them; this is the way to see them all.
 */
export function LadderTablePanel({ read }: { read: Hip4MarketsTabRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.odds ?? null;
  const readAt = block?.readAt ?? null;
  const rows = ladderRows(block?.data?.rows ?? []);
  const nothing = block?.data != null && rows.length === 0;
  const count = `${formatCount(rows.length)} ${rows.length === 1 ? "ladder" : "ladders"}`;
  const unread = rows.reduce((sum, row) => sum + row.unread, 0);

  const tip = (row: LadderRow) => (
    <>
      <TipTitle>{`${assetText(row.asset)} at ${closesText(row.closesAt, readAt)} UTC`}</TipTitle>
      <TipLine>
        <TipFigure label="Deployer" value={deployerLabel(row.deployer)} />
        <TipFigure label="Quoted strikes" value={formatCount(row.strikes)} />
        {row.unquoted > 0 && <TipFigure label="With no quote" value={formatCount(row.unquoted)} />}
      </TipLine>
    </>
  );

  return (
    <Panel
      id="hip4-markets-ladder-table"
      title="Price ladders"
      suffix={rows.length > 0 ? `${count}, by closing time` : "by closing time"}
      capture={rows.length > 0 ? { filename: "hip4-price-ladders", claim: `Where HIP-4 quotes put even odds at the close, on ${count}.` } : false}
      legend={
        rows.length > 0 && (
          <Legend>
            <span>Even odds: as likely above as below, from the middle of the books</span>
            <span>A ladder is one asset, closing time and deployer</span>
            {unread > 0 && <span>{`Contracts not read on ${formatCount(unread)} ${unread === 1 ? "strike" : "strikes"}: their ladder's figure is a part`}</span>}
          </Legend>
        )
      }
      emptyLabel="No price market has five quoted strikes now"
      reserveHeight={360}
      skeletonSize={8}
      {...state}
      status={nothing ? "empty" : state.status}
    >
      {rows.length > 0 && (
        <div className={`${WHOLE_IN_IMAGE} flex min-h-0 flex-1 flex-col`}>
          <DataTable caption="Price ladders, the next to close first" columns={columns(readAt, phone)} rows={rows} rowId={(row) => row.id} rowHeight={28} rowTip={tip} phoneColumns={["ladder", "closes", "even"]} fill />
        </div>
      )}
    </Panel>
  );
}
