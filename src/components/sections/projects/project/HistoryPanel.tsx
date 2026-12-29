"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { compactCount } from "@/lib/formatters/numberFormatting";
import type { ProjectHistory, ProjectPage } from "@/services/projects";
import { changeText } from "../../hip3/shared/labels";
import { Key } from "../../hype/shared/ink";
import { LinesChart } from "../../hype/shared/LinesChart";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { Gap } from "../shared/Gap";
import { dayText, INDEX_LABEL, usdText } from "../shared/labels";
import { GROWTH_FLOOR_USD, growthOf, monthRows, type MonthRow } from "./growth";

export const HISTORY_TITLE = "Has it grown, or did HYPE go up?";
const pick = (answer: ProjectPage) => answer.history;
const NO_FOOT_SOURCE = [] as const;
const isEmpty = (data: ProjectHistory) => monthRows(data).length === 0;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthText = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
const hypeText = (value: number) => `${compactCount(value)} HYPE`;
const changeCell = (value: number | null, title: string) => (value === null ? <Gap text="none" title={title} /> : changeText(value));

/** What it held at the end of each month, in dollars and counted in HYPE, the newest first. */
function MonthsTable({ data }: { data: ProjectHistory }) {
  const phone = useIsPhone();
  const rows = useMemo(() => monthRows(data), [data]);
  const none = "No figure at the end of the month before";
  const columns: DataTableColumn<MonthRow>[] = [
    { id: "month", header: "End of", width: "minmax(84px,1fr)", cell: (row) => monthText(row.month) },
    { id: "usd", header: "TVL", width: "minmax(72px,auto)", numeric: true, cell: (row) => usdText(row.usd) },
    { id: "usdChange", header: "Change", width: "minmax(72px,auto)", numeric: true, cell: (row) => changeCell(row.usdChange, none) },
    { id: "hype", header: "In HYPE", width: "minmax(88px,auto)", numeric: true, cell: (row) => (row.hype === null ? <Gap text="no price" title="HYPE has no daily close for this day" /> : hypeText(row.hype)) },
    { id: "hypeChange", header: "Change in HYPE", width: "minmax(104px,auto)", numeric: true, cell: (row) => changeCell(row.hypeChange, none) },
  ];
  return <DataTable caption="Value deposited at the end of each month" columns={phone ? columns.filter((column) => column.id !== "usdChange" && column.id !== "hype") : columns} rows={rows} rowId={(row) => row.month} rowHeight={32} pageSize={10} captureRows={10} />;
}

/**
 * The value of the project on Hyperliquid from a common start, in dollars and counted in HYPE. The two lines part by the
 * price of HYPE alone: where only the dollars rise, nobody deposited. In Tables, the end of each month.
 */
export function HistoryPanel({ read }: { read: ReadState<ProjectPage> }) {
  const tables = usePanelView() === "tables";
  const state = useBlockPanel(read, pick, { expected: NO_FOOT_SOURCE, isEmpty });
  const data = read.data?.history.data ?? null;
  const growth = useMemo(() => (data ? growthOf(data) : null), [data]);
  const day = (index: number) => (growth ? dayText(growth.days[index]) : "");
  const at = (values: ReadonlyArray<number | null> | undefined, index: number) => (values?.[index] == null ? "no figure" : (values[index] as number).toFixed(0));
  // Without enough days for a curve the months are still true: the panel shows them in every view.
  const table = tables || (data !== null && growth === null);
  return (
    <Panel
      id="project-history"
      title={HISTORY_TITLE}
      suffix={table ? "end of each month" : growth ? `since ${dayText(growth.days[0])}` : "on Hyperliquid"}
      capture={{ filename: "project-growth", claim: growth ? `Its value on Hyperliquid moved ${changeText(growth.usdChange)} in dollars and ${changeText(growth.hypeChange)} counted in HYPE since ${dayText(growth.days[0])}, by a third-party index.` : undefined }}
      figures={
        growth && (
          <Figures>
            <Figure label="In dollars" value={changeText(growth.usdChange)} sub={`${dayText(growth.days[0])} to ${dayText(growth.lastDay)}`} />
            <Figure label="Counted in HYPE" value={changeText(growth.hypeChange)} sub="the price taken out" />
          </Figures>
        )
      }
      legend={
        <>
          {!table && <Key ink="blue">In dollars</Key>}
          {!table && <Key ink="amber">Counted in HYPE</Key>}
          <Legend
            items={[
              ...(!table ? [{ label: "Both start at 100" }] : []),
              { label: "Stablecoin deposits fall in the HYPE count when its price rises" },
              ...(data !== null && growth === null ? [{ label: `No curve: too few days at ${usdText(GROWTH_FLOOR_USD)} or more` }] : []),
              { label: `Source: Hyperliquid for HYPE's price, ${INDEX_LABEL.toLowerCase()} for the TVL` },
            ]}
          />
        </>
      }
      emptyLabel="No day is stored for this project"
      skeleton="block"
      reserveHeight={280}
      {...state}
      source={NO_FOOT_SOURCE}
    >
      {data && table && <MonthsTable data={data} />}
      {growth && !table && (
        <ChartFill height={260}>
          {(height) => (
            <LinesChart
              height={height}
              days={growth.days}
              series={[
                { id: "usd", ink: "blue", values: growth.usd },
                { id: "hype", ink: "amber", values: growth.hype },
              ]}
              level={{ value: 100, text: "" }}
              label="Value of the project on Hyperliquid in dollars and counted in HYPE, 100 on the first day"
              axisText={(value) => String(Math.round(value))}
              describe={(index) => `${day(index)}: in dollars ${at(growth.usd, index)}, counted in HYPE ${at(growth.hype, index)}`}
              tip={(index) => (
                <>
                  <TipTitle>{day(index)}, 00:00 UTC</TipTitle>
                  <TipLine>
                    <TipFigure label="In dollars" value={at(growth.usd, index)} />
                    <TipFigure label="Counted in HYPE" value={at(growth.hype, index)} />
                  </TipLine>
                  <TipLine>{`100 is ${day(0)}`}</TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
