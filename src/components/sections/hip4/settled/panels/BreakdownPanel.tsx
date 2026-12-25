"use client";

import { useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Settled, Hip4SettledBreakdown, Hip4SettledDelay } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { BarValue } from "../../activity/cells";
import { partOf } from "../../activity/model";
import { Dash, WHOLE_IN_IMAGE } from "../../shared/cells";
import { DeployerName } from "../../shared/DeployerName";
import { hip4Door } from "../../shared/doors";
import { categoryName, deployerName, DETAIL_TEXT, KIND_TEXT, resultsText, spanText, WHY } from "../labels";
import type { Hip4SettledRead } from "../read";

const pick = (answer: Hip4Settled) => answer.breakdown;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;

export type Grouping = "detail" | "category" | "deployer";
const GROUPINGS: ReadonlyArray<{ value: Grouping; label: string }> = [
  { value: "detail", label: "Detail" },
  { value: "category", label: "Category" },
  { value: "deployer", label: "Deployer" },
];
export const GROUPING_HEADER: Readonly<Record<Grouping, string>> = { detail: "Detail given", category: "Category", deployer: "Deployer" };

export interface GroupRow {
  id: string;
  name: string;
  /** The registry name (or `protocol`) a row of the deployers leads to; null for the other rows. */
  link: string | null;
  results: number;
  yes: number;
  no: number;
  fraction: number;
  delay: Hip4SettledDelay;
}

/** The rows of a grouping, in the order of the answer (most results first). */
export function groupRows(data: Hip4SettledBreakdown, grouping: Grouping): GroupRow[] {
  if (grouping === "detail") return data.byDetail.map((row) => ({ ...row, id: row.detail, name: DETAIL_TEXT[row.detail], link: null }));
  if (grouping === "category") return data.byCategory.map((row) => ({ ...row, id: row.category ?? "unknown", name: categoryName(row.category), link: null }));
  return data.byDeployer.map((row) => ({ ...row, id: row.deployer ?? "unknown", name: deployerName(row.deployer), link: row.inRegistry || row.deployer === "protocol" ? row.deployer : null }));
}

export const nameCell = (row: GroupRow) => <span className="truncate">{row.link === null ? row.name : <DeployerName deployer={row.link} />}</span>;

export const delayCell = (row: GroupRow, end = true) =>
  row.delay.medianMs === null ? <Dash why={row.results === 0 ? WHY.noResult : WHY.noExactInstant} end={end} /> : <span>{spanText(row.delay.medianMs)}</span>;

function tableColumns(grouping: Grouping, max: number, total: number): Array<FitColumn<GroupRow>> {
  const list: Array<FitColumn<GroupRow> | false> = [
    { id: "name", header: GROUPING_HEADER[grouping], width: "minmax(130px,1.2fr)", need: 130, fold: 0, cell: nameCell },
    {
      id: "results",
      header: "Results",
      width: "minmax(140px,1.6fr)",
      need: 140,
      fold: 0,
      numeric: true,
      cell: (row) => <BarValue text={formatCount(row.results)} value={row.results} max={max} />,
    },
    { id: "share", header: "Share", width: "minmax(56px,0.5fr)", need: 56, fold: 1, numeric: true, cell: (row) => shareText(row.results, total) },
    // What a result with no detail settled on is not said by the source: it is counted, never split into Yes and No.
    grouping !== "detail" && { id: "yes", header: KIND_TEXT.yes, width: "minmax(52px,0.5fr)", need: 52, fold: 0, numeric: true, cell: (row) => formatCount(row.yes) },
    grouping !== "detail" && { id: "no", header: KIND_TEXT.no, width: "minmax(52px,0.5fr)", need: 52, fold: 0, numeric: true, cell: (row) => formatCount(row.no) },
    grouping !== "detail" && { id: "fraction", header: KIND_TEXT.fraction, width: "minmax(64px,0.5fr)", need: 64, fold: 2, numeric: true, cell: (row) => formatCount(row.fraction) },
    { id: "delay", header: "Median delay", width: "minmax(96px,0.7fr)", need: 96, fold: 0, numeric: true, cell: (row) => delayCell(row) },
  ];
  return list.filter((column): column is FitColumn<GroupRow> => column !== false);
}

export function shareText(part: number, total: number): string {
  const share = partOf(part, total);
  if (share === null) return "0%";
  return share > 0 && share < 0.001 ? "<0.1%" : `${(share * 100).toFixed(1)}%`;
}

/**
 * The results held, by what the source gives with them, by category or by deployer (a switch reads nothing). Every
 * registry entry has a row, one with no result a real 0.
 */
export function BreakdownPanel({ read }: { read: Hip4SettledRead }) {
  const phone = useIsPhone();
  const [grouping, setGrouping] = useState<Grouping>("category");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.breakdown.data ?? null;
  const rows = data ? groupRows(data, grouping) : [];
  const total = rows.reduce((sum, row) => sum + row.results, 0);
  const max = Math.max(0, ...rows.map((row) => row.results));
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const lead = rows.length > 0 && rows[0].results > 0 ? rows[0] : null;

  return (
    <Panel
      id="hip4-settled-breakdown"
      title="Breakdown"
      suffix={`by ${grouping}, every result held`}
      control={<PanelSegment label="Group the results by" options={GROUPINGS} value={grouping} onChange={setGrouping} />}
      capture={{
        filename: `hip4-results-by-${grouping}`,
        claim: lead ? `${lead.name}: ${resultsText(lead.results)} of the ${formatCount(total)} held, ${shareText(lead.results, total)}.` : undefined,
      }}
      legend={
        <Legend
          items={[
            { label: "Delay: from the closing time to an instant given to the second" },
            ...(grouping === "category" ? [{ label: "Category of the market's template" }] : []),
          ]}
          className="max-[760px]:whitespace-normal"
        />
      }
      door={grouping === "deployer" ? hip4Door("Deployers") : undefined}
      skeletonSize={4}
      reserveHeight={180}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.id}
          title="Breakdown of the results"
          description={`The results held, by ${grouping}.`}
          card={(row) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <span className="flex min-w-0 items-baseline gap-2 text-[14px] leading-5">
                <span className="min-w-0 truncate">{nameCell(row)}</span>
                <span className="mono ml-auto shrink-0 text-[13px] text-text-secondary">{`${resultsText(row.results)} · ${shareText(row.results, total)}`}</span>
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-x-3">
                {grouping !== "detail" && <CardValue label={KIND_TEXT.yes} value={formatCount(row.yes)} />}
                {grouping !== "detail" && <CardValue label={row.fraction > 0 ? "No · fraction" : KIND_TEXT.no} value={row.fraction > 0 ? `${formatCount(row.no)} · ${formatCount(row.fraction)}` : formatCount(row.no)} />}
                <CardValue label="Median delay" value={delayCell(row, false)} />
              </div>
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption={`Results by ${grouping}`} columns={fitColumns(tableColumns(grouping, max, total), boxWidth)} rows={rows} rowId={(row) => row.id} rowHeight={38} />
        </div>
      )}
    </Panel>
  );
}
