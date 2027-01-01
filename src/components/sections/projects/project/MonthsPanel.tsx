"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill, ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { compactCount, compactHype } from "@/lib/formatters/numberFormatting";
import type { ProjectHistory, ProjectPage } from "@/services/projects";
import { changeText } from "../../hip3/shared/labels";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { SignedColumns } from "../../traders/shared/charts/SignedColumns";
import { Gap } from "../shared/Gap";
import { dayText, INDEX_LABEL, LENDING_NOTE, usdText } from "../shared/labels";
import { hypeNotRead } from "../shared/reasons";
import { endsItsMonth, monthMoves, monthRows, monthUnderWay, type MonthMove, type MonthRow } from "./growth";

export const MONTHS_TITLE = "Which months did it grow?";
const pick = (answer: ProjectPage) => answer.history;
const NO_FOOT_SOURCE = [] as const;
const isEmpty = (data: ProjectHistory) => monthRows(data).length === 0;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortMonth = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1];
const monthText = (month: string) => `${shortMonth(month)} ${month.slice(0, 4)}`;
/** "Jan to Nov 2026", or "Mar 2025 to Feb 2026". */
const spanText = (first: string, last: string) => (first === last ? monthText(first) : `${first.slice(0, 4) === last.slice(0, 4) ? shortMonth(first) : monthText(first)} to ${monthText(last)}`);
const moveText = (value: number) => `${value > 0 ? "+" : ""}${compactHype(value, { decimals: 2 })} HYPE`;
/** A mark of the scale: "-2M", "0". */
const axisText = (value: number) => compactHype(value, { decimals: 1 }).replace(".0", "");
const changeCell = (value: number | null) => (value === null ? <Gap text="none" title="No figure at the end of the month before" /> : changeText(value));
const unreadHype = <Gap text="not read" title="HYPE's daily closes could not be read" />;
const CHART_HEIGHT = 260;

/** What it held at the end of each month, in dollars and counted in HYPE, the newest first. */
function MonthsTable({ rows, unpriced }: { rows: readonly MonthRow[]; unpriced: boolean }) {
  const phone = useIsPhone();
  const running = monthUnderWay(rows, Date.now());
  /** A month still running, or one whose stored days stop before its end. */
  const mark = (row: MonthRow) => (row === running ? ", so far" : endsItsMonth(row) ? null : ", in part");
  const columns: DataTableColumn<MonthRow>[] = [
    { id: "month", header: "End of", width: "minmax(84px,1fr)", cell: (row) => (mark(row) ? <span title={`Its last stored day is ${dayText(row.day)}`}>{monthText(row.month)}<span className="text-text-secondary">{mark(row)}</span></span> : monthText(row.month)) },
    { id: "usd", header: "TVL", width: "minmax(72px,auto)", numeric: true, cell: (row) => usdText(row.usd) },
    { id: "usdChange", header: "Change", width: "minmax(72px,auto)", numeric: true, cell: (row) => changeCell(row.usdChange) },
    { id: "hype", header: "In HYPE", width: "minmax(88px,auto)", numeric: true, cell: (row) => (unpriced ? unreadHype : row.hype === null ? <Gap text="no price" title="HYPE has no daily close for this day" /> : `${compactCount(row.hype)} HYPE`) },
    { id: "hypeChange", header: "Change in HYPE", width: "minmax(104px,auto)", numeric: true, cell: (row) => (unpriced ? unreadHype : changeCell(row.hypeChange)) },
  ];
  return <DataTable caption="Value deposited at the end of each month" columns={phone ? columns.filter((column) => column.id !== "usdChange" && column.id !== "hype") : columns} rows={rows} rowId={(row) => row.month} rowHeight={32} pageSize={10} captureRows={10} />;
}

function MoveTip({ move, unfinished }: { move: MonthMove; unfinished: boolean }) {
  return (
    <>
      <TipTitle>{`${monthText(move.month)}${unfinished && move.row ? `, to ${dayText(move.row.day)}` : ""}`}</TipTitle>
      {move.row === null ? (
        <TipLine>No figure stored for this month</TipLine>
      ) : (
        <>
          <TipLine>{move.change === null ? "No figure to compare with" : <TipFigure label="Change" value={moveText(move.change)} tone={move.change >= 0 ? "up" : "down"} />}</TipLine>
          <TipLine>
            {move.row.hype !== null && <TipFigure label="At its end" value={`${compactCount(move.row.hype)} HYPE`} />}
            <TipFigure label="In dollars" value={usdText(move.row.usd)} />
          </TipLine>
        </>
      )}
    </>
  );
}

/**
 * The same stored days month by month: how many HYPE the project gained or lost in each, which the two lines from a
 * common start do not say. In Tables, what it held at the end of each month. With too few months to compare, the panel is
 * its table alone.
 */
export function MonthsPanel({ read }: { read: ReadState<ProjectPage> }) {
  const view = usePanelView();
  const state = useBlockPanel(read, pick, { expected: NO_FOOT_SOURCE, isEmpty });
  const data = read.data?.history.data ?? null;
  const rows = useMemo(() => (data ? monthRows(data) : []), [data]);
  const moves = useMemo(() => (data ? monthMoves(data) : []), [data]);
  const drawn = moves.length > 0;
  const table = view === "tables" || !drawn;
  const running = monthUnderWay(rows, Date.now());
  const lends = (read.data?.index.data?.borrowedUsd ?? 0) > 0;
  const cut = (move: MonthMove) => move.row !== null && move.month !== running?.month && !(endsItsMonth(move.row) && move.startsWhole);
  const unfinished = (move: MonthMove) => move.month === running?.month || cut(move);
  const whole = moves.filter((move): move is MonthMove & { change: number } => move.change !== null && !unfinished(move));
  const up = whole.filter((move) => move.change > 0).length;
  const most = whole.reduce<(typeof whole)[number] | null>((best, move) => (best === null || Math.abs(move.change) > Math.abs(best.change) ? move : best), null);
  return (
    <Panel
      id="project-months"
      title={MONTHS_TITLE}
      suffix={table ? "end of each month" : "counted in HYPE"}
      capture={{ filename: "project-months", claim: whole.length > 0 ? `Counted in HYPE, it grew in ${up} of its last ${whole.length} whole months, by a third-party index.` : undefined }}
      figures={
        most && (
          <Figures>
            <Figure label="Whole months up" value={`${up} of ${whole.length}`} sub={spanText(whole[0].month, whole[whole.length - 1].month)} />
            <Figure label="Largest move" size="sm" value={moveText(most.change)} sub={monthText(most.month)} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            ...(!table && up > 0 ? [{ label: "Gained", tone: "up" as const }] : []),
            ...(!table && up < whole.length ? [{ label: "Lost", tone: "down" as const }] : []),
            ...(!table && running ? [{ label: `Under way, to ${dayText(running.day)}`, tone: "grey" as const }] : []),
            ...(!table && moves.some(cut) ? [{ label: "A month stored in part, or the one after it", tone: "grey" as const }] : []),
            { label: "Read at 00:00 UTC of the last day of each month" },
            { label: "Stablecoin deposits fall in the HYPE count when its price rises, and rise when it falls" },
            ...(lends ? [{ label: LENDING_NOTE }] : []),
            { label: `Source: Hyperliquid for HYPE's price, ${INDEX_LABEL.toLowerCase()} for the TVL` },
          ]}
        />
      }
      emptyLabel="No month is stored for this project"
      skeleton="block"
      reserveHeight={CHART_HEIGHT}
      {...state}
      source={NO_FOOT_SOURCE}
    >
      {drawn && (
        <ChartPart>
          <ChartFill height={CHART_HEIGHT}>
            {(height) => (
              <SignedColumns
                height={height}
                columns={moves.map((move) => ({ key: move.month, value: move.change, tone: unfinished(move) ? "quiet" : (move.change ?? 0) >= 0 ? "up" : "down" }))}
                label="Change of the project's value on Hyperliquid in each month, counted in HYPE"
                axisText={axisText}
                slotText={(index) => shortMonth(moves[index].month)}
                from="end"
                describe={(index) => `${monthText(moves[index].month)}: ${moves[index].change === null ? "no figure" : moveText(moves[index].change as number)}`}
                tip={(index) => <MoveTip move={moves[index]} unfinished={unfinished(moves[index])} />}
              />
            )}
          </ChartFill>
        </ChartPart>
      )}
      {/* All shows the chart alone, as the other pairs of the page: the table is one click away, in Tables. */}
      {rows.length > 0 && table && (
        <TablePart>
          <MonthsTable rows={rows} unpriced={hypeNotRead(read.data?.history)} />
        </TablePart>
      )}
    </Panel>
  );
}
