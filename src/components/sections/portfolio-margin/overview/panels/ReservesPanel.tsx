"use client";

import { useMemo, type ReactNode } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PmOverview, PmReserveRow, PmReserves } from "@/services/portfolio-margin";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { amountText, capUse, pctText, REASON, usdText } from "../model";
import type { PmRead } from "../read";
import { CapCell, ReserveName } from "./cells";

const pick = (answer: PmOverview) => answer.reserves;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: PmReserves) => data.rows.length === 0;

const lentOnly = (row: PmReserveRow, value: number | null, text: (value: number) => string) =>
  row.role === "collateral" ? <NoData reason={REASON.collateralNotBorrowed} /> : value === null ? <NoData reason={REASON.noPrice} /> : text(value);

const usdCell = (usd: number | null) => (usd === null ? <NoData reason={REASON.noPrice} /> : usdText(usd));
const borrowedCell = (row: PmReserveRow) => (row.role === "collateral" ? <NoData reason={REASON.collateralNotBorrowed} /> : usdCell(row.borrowedUsd));
const utilizationCell = (row: PmReserveRow) => lentOnly(row, row.utilization, pctText);
const borrowRateCell = (row: PmReserveRow) => lentOnly(row, row.borrowRate, pctText);
const supplyRateCell = (row: PmReserveRow) => lentOnly(row, row.supplyRate, pctText);
const freeCell = (row: PmReserveRow) => lentOnly(row, row.freeLiquidity, (value) => amountText(value, row.name));
const ltvCell = (row: PmReserveRow) =>
  row.role === "lent" || row.liquidationThreshold === null ? <NoData reason={REASON.lentNoThreshold} /> : `${row.ltv.toFixed(2)} / ${row.liquidationThreshold.toFixed(3)}`;
const capCell = (row: PmReserveRow, side: "supply" | "borrow") => {
  const use = capUse(row, side);
  if (use) return <CapCell use={use} />;
  return <NoData reason={side === "borrow" && row.role === "collateral" ? REASON.noBorrowCap : REASON.noCap} />;
};

/** One line of the turned table: a measure, and its cell for each reserve. */
interface Measure {
  id: string;
  label: string;
  cell: (row: PmReserveRow) => ReactNode;
}
const capText = (row: PmReserveRow, side: "supply" | "borrow") => {
  const use = capUse(row, side);
  return use ? pctText(use.share) : capCell(row, side);
};
/** The measures of the reserves, top to bottom. The heading of the column is the token, so an amount in units does not repeat it. */
const MEASURES: readonly Measure[] = [
  { id: "role", label: "Use", cell: (row) => (row.role === "lent" ? "Lent" : "Collateral") },
  { id: "supplied", label: "Supplied", cell: (row) => usdCell(row.suppliedUsd) },
  { id: "borrowed", label: "Borrowed", cell: borrowedCell },
  { id: "utilization", label: "Utilization", cell: utilizationCell },
  { id: "borrowRate", label: "Borrow rate", cell: borrowRateCell },
  { id: "supplyRate", label: "Supply rate", cell: supplyRateCell },
  { id: "free", label: "Free, in units", cell: (row) => lentOnly(row, row.freeLiquidity, (value) => amountText(value, row.name).replace(` ${row.name}`, "")) },
  { id: "ltv", label: "LTV / threshold", cell: ltvCell },
  { id: "supplyCap", label: "Supply cap used", cell: (row) => capText(row, "supply") },
  { id: "borrowCap", label: "Borrow cap used", cell: (row) => capText(row, "borrow") },
];
/** The most reserves the turned table holds at half a page. */
export const TURNED_MOST = 5;

/** The reserves as columns: a few reserves with ten figures each read better down than across a whole page. */
function TurnedReserves({ rows }: { rows: readonly PmReserveRow[] }) {
  const columns: DataTableColumn<Measure>[] = [
    { id: "measure", header: "Reserve", width: "minmax(max-content,1fr)", cell: (measure) => <span className="text-text-secondary">{measure.label}</span> },
    ...rows.map((row): DataTableColumn<Measure> => ({ id: String(row.token), header: row.name, width: "minmax(max-content,0.6fr)", numeric: true, cell: (measure) => measure.cell(row) })),
  ];
  return <DataTable caption="Portfolio margin reserves, one a column" columns={columns} rows={MEASURES} rowId={(measure) => measure.id} rowHeight={38} captureRows={MEASURES.length} />;
}

/**
 * Every reserve of portfolio margin, as Hyperliquid reads it: what is supplied and borrowed, the utilization and the two
 * rates of a lent reserve, the loan-to-value and liquidation threshold of a collateral one, and the share of the caps of
 * Hyperliquid's documentation in use. The rows are the reserves of the read, any number of them. A figure a role does not
 * have is an en dash with its reason; a column no row fills folds away. `turned`: one reserve a column, at half a page.
 */
export function ReservesPanel({ read, turned = false }: { read: PmRead; turned?: boolean }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.reserves ?? null;
  const data = block?.data ?? null;
  const rows = useMemo(() => data?.rows ?? [], [data]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const anyLent = rows.some((row) => row.role === "lent");
    const anyCollateral = rows.some((row) => row.role === "collateral");
    const anyBorrowCap = rows.some((row) => row.capUsed.borrow !== null);
    const anySupplyCap = rows.some((row) => row.capUsed.supply !== null);
    const list: Array<FitColumn<PmReserveRow> | false> = [
      { id: "reserve", header: "Reserve", width: track(120, true), need: 120, fold: 0, cell: (row) => <ReserveName name={row.name} role={row.role} /> },
      { id: "supplied", header: "Supplied", width: track(84), need: 84, fold: 0, numeric: true, cell: (row) => usdCell(row.suppliedUsd) },
      anyLent && { id: "borrowed", header: "Borrowed", width: track(84), need: 84, fold: 0, numeric: true, cell: borrowedCell },
      anyLent && { id: "utilization", header: "Utilization", width: track(84), need: 84, fold: 0, numeric: true, cell: utilizationCell },
      anyLent && { id: "borrowRate", header: "Borrow rate", width: track(88), need: 88, fold: 0, numeric: true, cell: borrowRateCell },
      anyLent && { id: "supplyRate", header: "Supply rate", width: track(88), need: 88, fold: 2, numeric: true, cell: supplyRateCell },
      anyLent && { id: "free", header: "Free to borrow", width: track(108), need: 108, fold: 4, numeric: true, cell: freeCell },
      anyCollateral && { id: "ltv", header: "LTV / threshold", width: track(116), need: 116, fold: 3, numeric: true, cell: ltvCell },
      anySupplyCap && { id: "supplyCap", header: "Supply cap used", width: track(112), need: 112, fold: 1, numeric: true, cell: (row) => capCell(row, "supply") },
      anyBorrowCap && { id: "borrowCap", header: "Borrow cap used", width: track(112), need: 112, fold: 1, numeric: true, cell: (row) => capCell(row, "borrow") },
    ];
    return fitColumns(list.filter((column): column is FitColumn<PmReserveRow> => column !== false), phone ? 0 : boxWidth);
  }, [rows, phone, boxWidth]);

  const tip = (row: PmReserveRow) => (
    <>
      <TipTitle>{row.name}</TipTitle>
      <TipLine>
        <TipFigure label="Supplied" value={amountText(row.supplied, row.name)} />
        {row.role === "lent" && <TipFigure label="Borrowed" value={amountText(row.borrowed, row.name)} />}
        {row.oraclePx !== null && <TipFigure label="Oracle price" value={`$${row.oraclePx.toLocaleString("en-US", { maximumFractionDigits: 4 })}`} />}
      </TipLine>
      {row.role === "collateral" && row.liquidationThreshold !== null && (
        <TipLine>
          <TipFigure label="Loan-to-value" value={row.ltv.toFixed(2)} />
          <TipFigure label="Liquidation threshold" value={row.liquidationThreshold.toFixed(3)} />
        </TipLine>
      )}
      {row.role === "lent" && row.supplyRate !== null && (
        <TipLine>
          <TipFigure label="Supply rate" value={pctText(row.supplyRate)} />
          {row.freeLiquidity !== null && <TipFigure label="Free to borrow" value={amountText(row.freeLiquidity, row.name)} />}
        </TipLine>
      )}
    </>
  );

  const capsDay = data ? formatUtcDay(data.capsSource.readAt) : "";
  const top = rows.find((row) => row.role === "lent" && row.utilization !== null);
  const claim = top && top.utilization !== null && top.borrowRate !== null ? `${top.name} is ${pctText(top.utilization)} borrowed, at ${pctText(top.borrowRate)} a year.` : undefined;

  return (
    <Panel
      id="pm-reserves"
      title="Reserves"
      suffix="now"
      capture={{ filename: "portfolio-margin-reserves", claim }}
      legend={
        data ? (
          <Legend
            items={[
              { label: "Rates per year, at the read" },
              { label: `Caps: Hyperliquid's documentation, read ${capsDay}` },
              { label: "Threshold = 0.5 + 0.5 × LTV", captureHide: !turned && !columns.some((column) => column.id === "ltv") },
            ]}
          />
        ) : undefined
      }
      emptyLabel="No reserve is read"
      skeletonSize={4}
      reserveHeight={200}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => String(row.token)}
          title="Reserves"
          description="Every portfolio margin reserve as Hyperliquid reads it."
          card={(row) => (
            <PhoneCard
              head={<ReserveName name={row.name} role={row.role} />}
              values={
                row.role === "lent"
                  ? [<CardValue key="s" label="Supplied" value={usdCell(row.suppliedUsd)} />, <CardValue key="u" label="Utilization" value={utilizationCell(row)} />, <CardValue key="r" label="Borrow rate" value={borrowRateCell(row)} />]
                  : [<CardValue key="s" label="Supplied" value={usdCell(row.suppliedUsd)} />, <CardValue key="l" label="LTV / threshold" value={ltvCell(row)} />, <CardValue key="c" label="Supply cap used" value={capCell(row, "supply")} />]
              }
            />
          )}
        />
      ) : turned ? (
        <TurnedReserves rows={rows} />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Portfolio margin reserves" columns={columns} rows={rows} rowId={(row) => String(row.token)} rowHeight={38} rowTip={tip} emptyLabel="No reserve is read" />
        </div>
      )}
    </Panel>
  );
}
