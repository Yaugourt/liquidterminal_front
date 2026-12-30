"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Markets } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { WHOLE_IN_IMAGE, Words } from "../../shared/cells";
import { categoryText, collateralText } from "../../shared/labels";
import { closingDayRows, type ClosingDayRow } from "../charts-model";
import { marketsText } from "../labels";
import type { Hip4MarketsTabRead } from "../read";

const pick = (answer: Hip4Markets) => answer.schedule;
const EXPECTED = ["hyperliquid"] as const;

const categoriesText = (row: ClosingDayRow) => row.categories.map(({ category, markets }) => `${categoryText(category)} ${formatCount(markets)}`).join(" · ");

const usdcText = (row: ClosingDayRow) => (row.usdc === null ? null : `${row.part ? "at least " : ""}${collateralText(row.usdc)}`);

const columns = (hasCollateral: boolean): Array<DataTableColumn<ClosingDayRow>> => [
  { id: "day", header: "UTC day", width: "minmax(56px,0.6fr)", cell: (row) => <span className="mono">{formatUtcDay(row.at)}</span>, sortValue: (row) => row.at, firstDirection: "asc" },
  { id: "markets", header: "Markets", width: "minmax(64px,0.5fr)", numeric: true, cell: (row) => formatCount(row.markets), sortValue: (row) => row.markets },
  { id: "categories", header: "By category", width: "minmax(150px,2fr)", cell: (row) => <span className="truncate" title={categoriesText(row)}>{categoriesText(row)}</span> },
  ...(hasCollateral
    ? [
        {
          id: "collateral",
          header: "Collateral, USDC",
          width: "minmax(108px,1fr)",
          numeric: true,
          absent: "No market of the day has a collateral figure",
          // Words beside a figure keep the page's face: "at least" is not one.
          cell: (row: ClosingDayRow) => (row.part && row.usdc !== null ? <Words>{usdcText(row)}</Words> : usdcText(row)),
          sortValue: (row: ClosingDayRow) => row.usdc,
        },
      ]
    : []),
];

/** The closing days in figures, the Tables view only: elsewhere the two charts of the schedule say the same. */
export function ClosingDaysPanel({ read }: { read: Hip4MarketsTabRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const schedule = read.data?.schedule.data ?? null;
  const { rows, hasCollateral, empty } = closingDayRows(schedule?.days ?? []);
  const span = `${formatCount(schedule?.days.length ?? 0)} days`;
  const nothing = schedule !== null && rows.length === 0 && state.status !== "loading" && state.status !== "error";

  return (
    <Panel
      id="hip4-markets-days"
      title="Closing days"
      suffix={schedule ? `live markets, next ${span}` : "live markets"}
      capture={rows.length > 0 ? { filename: "hip4-closing-days", claim: `Live HIP-4 markets by closing day over the next ${span}.` } : false}
      legend={
        schedule && (
          <Legend>
            <span>The first day counts from the read</span>
            {empty > 0 && <span>{`Left out: ${formatCount(empty)} ${empty === 1 ? "day" : "days"} with no closing`}</span>}
            {hasCollateral && <span>Collateral: USDC locked now, our own method</span>}
            <span>{`Not listed: ${marketsText(schedule.later.total)} closing later, ${formatCount(schedule.noKey.total)} with no closing time`}</span>
          </Legend>
        )
      }
      emptyLabel="No live market closes in these days"
      reserveHeight={360}
      skeletonSize={8}
      {...state}
      status={nothing ? "empty" : state.status}
    >
      {rows.length > 0 && (
        <div className={`${WHOLE_IN_IMAGE} flex min-h-0 flex-1 flex-col`}>
          <DataTable caption={`Live markets by UTC day of their closing time, next ${span}`} columns={columns(hasCollateral)} rows={rows} rowId={(row) => String(row.at)} rowHeight={32} phoneColumns={["day", "markets", "collateral"]} fill />
        </div>
      )}
    </Panel>
  );
}
