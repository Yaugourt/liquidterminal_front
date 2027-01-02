"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { DoorLink } from "@/components/socle/DoorLink";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Deployers, Hip4DeployersTable, Hip4DeployerTableRow } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { collateralText, contractsText } from "../../shared/labels";
import { hip4Door } from "../../shared/doors";
import { deployerLabel } from "../../shared/DeployerName";
import { Dash, WHOLE_IN_IMAGE, Words } from "../../shared/cells";
import { DeployerCell, TwoLine } from "../cells";
import { deployerScale, plural, scaleTip, WHY } from "../labels";
import { availableMeasures, columnEmpty, measureValue, MEASURES, rankRows, type Measure } from "../model";
import type { Hip4DeployersRead } from "../read";

const pick = (answer: Hip4Deployers) => answer.table;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4DeployersTable) => data.rows.length === 0;

const contractsCell = (row: Hip4DeployerTableRow) => (row.contracts24h === null ? <Dash why={WHY.contracts} /> : <span title={`${formatCount(row.contracts24h)} contracts`}>{contractsText(row.contracts24h)}</span>);
const collateralCell = (row: Hip4DeployerTableRow) => (row.collateralUsdc === null ? <Dash why={WHY.collateral} /> : <span title={`${formatCount(row.collateralUsdc)} USDC`}>{collateralText(row.collateralUsdc)}</span>);
/** Why a row has no count of delegated addresses: a fact for the protocol, a gap of the read for an entry. */
const delegatesWhy = (row: Hip4DeployerTableRow) => (row.inRegistry ? WHY.delegations : WHY.noDelegation);
const delegatesCell = (row: Hip4DeployerTableRow) => (row.delegates === null ? <Dash why={delegatesWhy(row)} /> : formatCount(row.delegates));
const scaleCell = (row: Hip4DeployerTableRow, end = true) => {
  const scale = deployerScale(row.feeScale, row.marketsOpen);
  if (scale === null || row.feeScale === null) return <Dash why={WHY.noMarket} end={end} />;
  return (
    <span title={scaleTip(row.feeScale)}>
      <TwoLine main={row.feeScale.min === null ? <Words>{scale.main}</Words> : scale.main} sub={scale.sub} end={end} subOnScreen={row.feeScale.min === null} />
    </span>
  );
};

/** The columns of the table; the ones nothing was read for are left out and the rest fold to the box. */
function tableColumns(rows: readonly Hip4DeployerTableRow[]): Array<FitColumn<Hip4DeployerTableRow>> {
  const list: Array<FitColumn<Hip4DeployerTableRow> | false> = [
    { id: "name", header: "Deployer", width: "minmax(150px,1.5fr)", need: 150, fold: 0, cell: (row) => <DeployerCell row={row} /> },
    { id: "markets", header: "Open markets", width: "minmax(92px,0.7fr)", need: 92, fold: 0, numeric: true, cell: (row) => formatCount(row.marketsOpen) },
    !columnEmpty(rows, (row) => row.contracts24h) && { id: "contracts", header: "Contracts, 24h", width: "minmax(96px,0.8fr)", need: 96, fold: 0, numeric: true, cell: contractsCell },
    !columnEmpty(rows, (row) => row.collateralUsdc) && { id: "collateral", header: "Collateral, USDC", width: "minmax(108px,0.9fr)", need: 108, fold: 2, numeric: true, cell: collateralCell },
    !columnEmpty(rows, (row) => row.delegates) && { id: "delegated", header: "Delegated", width: "minmax(92px,0.7fr)", need: 92, fold: 3, numeric: true, cell: delegatesCell },
    { id: "fee", header: "Fee scale", width: "minmax(136px,1fr)", need: 136, fold: 1, numeric: true, cell: (row) => scaleCell(row) },
  ];
  return list.filter((column): column is FitColumn<Hip4DeployerTableRow> => column !== false);
}

/** A row as a card on a phone: the name and address, three figures, then what the card has no column for. */
function DeployerCard({ row }: { row: Hip4DeployerTableRow }) {
  const figures = [
    <CardValue key="m" label="Open markets" value={formatCount(row.marketsOpen)} />,
    <CardValue key="c" label="Contracts, 24h" value={row.contracts24h === null ? <Dash why={WHY.contracts} end={false} /> : contractsText(row.contracts24h)} />,
    <CardValue key="k" label="Collateral, USDC" value={row.collateralUsdc === null ? <Dash why={WHY.collateral} end={false} /> : collateralText(row.collateralUsdc)} />,
  ];
  return (
    <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
      <DeployerCell row={row} />
      <div className="mt-1.5 grid grid-cols-3 gap-x-3">{figures}</div>
      <div className="mt-1.5 grid grid-cols-3 gap-x-3">
        <CardValue label="Delegated" value={row.delegates === null ? <Dash why={delegatesWhy(row)} end={false} /> : formatCount(row.delegates)} />
        <div className="col-span-2 min-w-0">
          <CardValue label="Fee scale" value={scaleCell(row, false)} />
        </div>
      </div>
    </li>
  );
}

/**
 * Every deployer of the registry and the protocol, one row each, ranked by the measure the switch names (no read on a
 * switch). The figures are sums of the open markets; a fee scale counts the outcomes that write it. The table never
 * scrolls sideways on a desktop width: the delegated count folds first (the Delegations panel holds it), then the
 * collateral, and the row's tip keeps both.
 */
export function DeployersPanel({ read }: { read: Hip4DeployersRead }) {
  const phone = useIsPhone();
  const [choice, setChoice] = useState<Measure>("contracts");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.table.data ?? null;
  const offered = useMemo(() => availableMeasures(data?.rows ?? []), [data]);
  const measure = offered.some(({ value }) => value === choice) ? choice : (offered[0]?.value ?? choice);
  const rows = useMemo(() => rankRows(data?.rows ?? [], measure), [data, measure]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = useMemo(() => fitColumns(tableColumns(rows), phone ? 0 : boxWidth), [rows, phone, boxWidth]);

  const tip = (row: Hip4DeployerTableRow) => (
    <>
      <TipTitle>{deployerLabel(row.deployer)}</TipTitle>
      {row.address !== null && <TipLine>{row.address}</TipLine>}
      <TipLine>
        <TipFigure label="Markets" value={formatCount(row.marketsOpen)} />
        <TipFigure label="Outcomes" value={formatCount(row.outcomesOpen)} />
      </TipLine>
      <TipLine>
        {row.contracts24h !== null && <TipFigure label="Contracts, 24h" value={formatCount(row.contracts24h)} />}
        {row.collateralUsdc !== null && <TipFigure label="Collateral, USDC" value={formatCount(row.collateralUsdc)} />}
      </TipLine>
      {row.delegates !== null && (
        <TipLine>
          <TipFigure label="Delegated" value={plural(row.delegates, "address", "addresses")} />
        </TipLine>
      )}
      {row.feeScale && <TipLine>{scaleTip(row.feeScale)}</TipLine>}
    </>
  );

  const shows = (id: string) => phone || columns.some((column) => column.id === id);
  const legend = [
    // Short, so the legend and its two doors keep to one line at 1280.
    { label: "Names as the registry gives them" },
    ...(shows("contracts") && offered.some(({ value }) => value === "contracts") ? [{ label: "Contracts, not dollars" }] : []),
    ...(shows("fee") ? [{ label: "Fee scales count outcomes" }] : []),
    { label: "Protocol is not in the registry" },
  ];

  const first = rows[0];
  const total = rows.reduce((sum, row) => sum + (measureValue(row, measure) ?? 0), 0);
  const words = MEASURES.find(({ value }) => value === measure)?.words ?? measure;
  const claim = first && total > 0 ? `Sorted by ${measure}, the first row holds ${pctText((measureValue(first, measure) ?? 0) / total)} of the ${words}.` : undefined;

  const marketsDoor = hip4Door("Markets");

  return (
    <Panel
      id="hip4-deployers-table"
      title="All deployers"
      suffix="the registry, and Protocol"
      control={
        offered.length > 1 ? (
          <span className="flex items-center gap-2">
            <span className="text-[13px] text-text-secondary max-[760px]:sr-only">Sort by</span>
            <PanelSegment label="Sort the deployers by a measure" options={offered} value={measure} onChange={setChoice} />
          </span>
        ) : undefined
      }
      capture={{ filename: "hip4-deployers", claim }}
      legend={
        <>
          <Legend items={legend} />
          {marketsDoor && <DoorLink {...marketsDoor} className="ml-auto" />}
        </>
      }
      door={hip4Door("Settled")}
      emptyLabel="No deployer to list"
      skeletonSize={6}
      reserveHeight={300}
      {...state}
    >
      {phone ? (
        <PhoneCards rows={rows} rowId={(row) => row.deployer} title="All deployers" description="The deployers of the registry and Protocol." card={(row) => <DeployerCard row={row} />} />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption="The deployers of the registry and Protocol" columns={columns} rows={rows} rowId={(row) => row.deployer} rowHeight={38} rowTip={tip} captureRows={8} emptyLabel="No deployer to list" />
        </div>
      )}
    </Panel>
  );
}
