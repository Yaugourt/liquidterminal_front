"use client";

import { useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Activity, Hip4ActivityWhere, Hip4WhereCategoryRow, Hip4WhereDeployerRow } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { deployerScale, scaleTip } from "../../deployers/labels";
import { TwoLine } from "../../deployers/cells";
import { columnEmpty } from "../../deployers/model";
import { Dash, WHOLE_IN_IMAGE, Words } from "../../shared/cells";
import { DeployerName, deployerLabel } from "../../shared/DeployerName";
import { hip4Door } from "../../shared/doors";
import { categoryText, contractsText } from "../../shared/labels";
import { BarValue } from "../cells";
import { WHY } from "../labels";
import type { Hip4ActivityRead } from "../read";

const pick = (answer: Hip4Activity) => answer.where;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4ActivityWhere) => data.marketsOpen === 0;

export type Grouping = "category" | "deployer";
const GROUPINGS: ReadonlyArray<{ value: Grouping; label: string }> = [
  { value: "category", label: "Category" },
  { value: "deployer", label: "Deployer" },
];

/** A row of either grouping: its id, its name as drawn and as text, and the fee scale a deployer's row has. */
export type WhereRow = (Hip4WhereCategoryRow | Hip4WhereDeployerRow) & { id: string; name: string };

/** The rows of a grouping, in the order of the answer (by contracts). */
export function whereRows(data: Hip4ActivityWhere, grouping: Grouping): WhereRow[] {
  return grouping === "category"
    ? data.byCategory.map((row) => ({ ...row, id: row.category, name: categoryText(row.category) }))
    : data.byDeployer.map((row) => ({ ...row, id: row.deployer, name: deployerLabel(row.deployer) }));
}

const nameCell = (row: WhereRow) =>
  "deployer" in row ? (
    <span className="truncate">
      <DeployerName deployer={row.deployer} listed={row.inRegistry} />
    </span>
  ) : (
    <span className="truncate">{row.name}</span>
  );

export const tradedCell = (row: WhereRow, end = true) =>
  row.marketsTraded === null ? <Dash why={WHY.traded} end={end} /> : <span>{`${formatCount(row.marketsTraded)} of ${formatCount(row.marketsOpen)}`}</span>;
const contractsCell = (row: WhereRow, max: number, end = true) =>
  row.contracts24h === null ? <Dash why={WHY.contracts} end={end} /> : <BarValue text={contractsText(row.contracts24h)} value={row.contracts24h} max={max} />;
const shareCell = (row: WhereRow, end = true) => (row.shareOfContracts === null ? <Dash why={WHY.share} end={end} /> : pctText(row.shareOfContracts));

export function scaleCell(row: WhereRow, end = true) {
  if (!("deployer" in row)) return null;
  const scale = deployerScale(row.feeScale, row.marketsOpen);
  if (scale === null || row.feeScale === null) return <Dash why={WHY.noMarket} end={end} />;
  return (
    <span title={scaleTip(row.feeScale)}>
      <TwoLine main={<Words>{scale.main}</Words>} sub={scale.sub} end={end} />
    </span>
  );
}

function tableColumns(rows: readonly WhereRow[], grouping: Grouping, max: number): Array<FitColumn<WhereRow>> {
  const list: Array<FitColumn<WhereRow> | false> = [
    { id: "name", header: grouping === "category" ? "Category" : "Deployer", width: "minmax(110px,1.2fr)", need: 110, fold: 0, cell: nameCell },
    // Without the 24 hour volumes nothing says which markets traded: the open ones are counted instead of a column of dashes.
    columnEmpty(rows, (row) => row.marketsTraded)
      ? { id: "open", header: "Open markets", width: "minmax(88px,0.6fr)", need: 88, fold: 0, numeric: true, cell: (row) => formatCount(row.marketsOpen) }
      : { id: "traded", header: "Traded", width: "minmax(88px,0.6fr)", need: 88, fold: 1, numeric: true, cell: (row) => tradedCell(row) },
    !columnEmpty(rows, (row) => row.contracts24h) && { id: "contracts", header: "Contracts, 24h", width: "minmax(130px,1fr)", need: 130, fold: 0, numeric: true, cell: (row) => contractsCell(row, max) },
    !columnEmpty(rows, (row) => row.shareOfContracts) && { id: "share", header: "Share", width: "minmax(64px,0.5fr)", need: 64, fold: 0, numeric: true, cell: (row) => shareCell(row) },
    grouping === "deployer" && { id: "scale", header: "Fee scale", width: "minmax(170px,1fr)", need: 170, fold: 2, numeric: true, cell: (row) => scaleCell(row) },
  ];
  return list.filter((column): column is FitColumn<WhereRow> => column !== false);
}

/**
 * Where the contracts of the last 24 hours are, by category or by deployer (a switch reads nothing). Every registry entry
 * has a row, one with no market a real 0; the markets no deployer runs are Protocol's.
 */
export function WherePanel({ read }: { read: Hip4ActivityRead }) {
  const phone = useIsPhone();
  const [grouping, setGrouping] = useState<Grouping>("category");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.where.data ?? null;
  const rows = data ? whereRows(data, grouping) : [];
  const max = Math.max(0, ...rows.map((row) => row.contracts24h ?? 0));
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = fitColumns(tableColumns(rows, grouping, max), boxWidth);
  const lead = rows.length > 0 && rows[0].contracts24h !== null && rows[0].contracts24h > 0 ? rows[0] : null;

  return (
    <Panel
      id="hip4-activity-where"
      title="Where the contracts are"
      suffix={`last 24 hours, by ${grouping}`}
      control={<PanelSegment label="Group the contracts by" options={GROUPINGS} value={grouping} onChange={setGrouping} />}
      controlWraps
      capture={{
        filename: `hip4-contracts-by-${grouping}`,
        claim: lead && lead.shareOfContracts !== null ? `${lead.name} holds ${pctText(lead.shareOfContracts)} of the HIP-4 contracts traded in 24 hours.` : undefined,
      }}
      figures={
        data && (
          <Figures>
            <Figure
              label="Contracts traded, 24h"
              value={data.contracts24h === null ? <Dash why={WHY.contracts} end={false} /> : contractsText(data.contracts24h)}
              sub={`on ${formatCount(data.marketsOpen)} open markets`}
            />
            {lead && lead.shareOfContracts !== null && <Figure label={grouping === "category" ? "Largest category" : "Most contracts"} size="sm" word value={lead.name} sub={`${pctText(lead.shareOfContracts)} of contracts`} />}
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Traded: markets with a contract in 24 hours" },
            { label: grouping === "category" ? "Category of the market's template" : "Deployer: the registry's name" },
          ]}
        />
      }
      door={grouping === "deployer" ? hip4Door("Deployers") : hip4Door("Markets")}
      emptyLabel="No open market"
      skeletonSize={4}
      reserveHeight={180}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.id}
          title="Where the contracts are"
          description={`The open markets and the contracts of the last 24 hours, by ${grouping}.`}
          card={(row) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <span className="block truncate text-[14px] leading-5">{nameCell(row)}</span>
              <div className="mt-1.5 grid grid-cols-3 gap-x-3">
                {columnEmpty(rows, (entry) => entry.marketsTraded) ? <CardValue label="Open markets" value={formatCount(row.marketsOpen)} /> : <CardValue label="Traded" value={tradedCell(row, false)} />}
                {!columnEmpty(rows, (entry) => entry.contracts24h) && <CardValue label="Contracts, 24h" value={row.contracts24h === null ? <Dash why={WHY.contracts} end={false} /> : contractsText(row.contracts24h)} />}
                {!columnEmpty(rows, (entry) => entry.shareOfContracts) && <CardValue label="Share" value={shareCell(row, false)} />}
              </div>
              {grouping === "deployer" && (
                <div className="mt-1.5">
                  <CardValue label="Fee scale" words value={scaleCell(row, false)} />
                </div>
              )}
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption={`Contracts of the last 24 hours by ${grouping}`} columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={38} />
        </div>
      )}
    </Panel>
  );
}
