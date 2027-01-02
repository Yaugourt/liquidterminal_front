"use client";

import { useMemo } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import { SplitBar } from "@/components/socle/SplitBar";
import type { BuilderCodesFeeSplitRow, BuilderCodesOverview } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { reasonText, usdText, WINDOW_TEXT } from "../../shared/labels";
import type { BuilderCodesRead } from "../read";

const pick = (answer: BuilderCodesOverview) => answer.feeSplit;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: { rows: readonly BuilderCodesFeeSplitRow[] }) => data.rows.length === 0;

/** The days a window holds: its fees are drawn per day, or 30 days would hide the last one. */
const DAYS: Partial<Record<BuilderCodesFeeSplitRow["window"], number>> = { "24h": 1, "7d": 7, "30d": 30 };
/** The width under which the split bar and the protocol part fold. */
const WHOLE_TABLE = 470;

/** Under this share a part of the bar would be a dot: the row then shows the figure instead of a bar. */
const MIN_VISIBLE_SHARE = 0.03;
const drawable = (row: BuilderCodesFeeSplitRow) => {
  const share = row.builderShare.value;
  return row.totalFees > 0 && share !== null && share >= MIN_VISIBLE_SHARE && 1 - share >= MIN_VISIBLE_SHARE;
};

/**
 * Every fee paid on the fills that carried a builder code, split into the builders' part and the rest (Hyperliquid's
 * fee), over 24 hours, 7 days and 30 days. The builder fees themselves are in the ribbon and the windows table; this
 * panel gives the total and the share, so no figure is repeated. In Charts, the same three windows as bars per day. In
 * Both the total of the day is the first row of the table: a figure over it would say it twice.
 */
export function FeeSplitPanel({ read }: { read: BuilderCodesRead }) {
  const view = usePanelView();
  const charts = view === "charts";
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const rows = useMemo(() => read.data?.feeSplit.data?.rows ?? [], [read.data]);
  const day = rows.find((row) => row.window === "24h") ?? null;
  const builderPart = (row: BuilderCodesFeeSplitRow) => row.totalFees - row.protocolFees;
  const all: DataTableColumn<BuilderCodesFeeSplitRow>[] = [
    { id: "window", header: "Window", width: "minmax(72px,auto)", cell: (row) => WINDOW_TEXT[row.window] },
    {
      id: "split",
      header: "Split",
      width: "minmax(0,1fr)",
      cell: (row) =>
        drawable(row) ? (
          <SplitBar
            className="w-full"
            parts={[
              { value: builderPart(row), tone: "hip3" },
              { value: row.protocolFees, tone: "muted" },
            ]}
          />
        ) : (
          <span className="mono text-text-secondary">{row.builderShare.value === null ? "" : pctText(row.builderShare.value)}</span>
        ),
    },
    { id: "total", header: "Total fees", width: "minmax(84px,auto)", numeric: true, cell: (row) => usdText(row.totalFees) },
    { id: "protocol", header: "Protocol fees", width: "minmax(96px,auto)", numeric: true, cell: (row) => usdText(row.protocolFees) },
    { id: "share", header: "Builder share", width: "minmax(96px,auto)", numeric: true, cell: (row) => (row.builderShare.value === null ? <NoData reason={reasonText(row.builderShare.reason)} /> : pctText(row.builderShare.value)) },
  ];
  // A narrow box keeps the window, the total and the share: the split bar and the protocol part fold.
  const columns = boxWidth < WHOLE_TABLE ? all.filter((column) => column.id !== "split" && column.id !== "protocol") : all;
  // Oldest and longest first, as time runs.
  const perDay = [...rows].reverse().flatMap((row) => (DAYS[row.window] ? [{ row, builders: builderPart(row) / DAYS[row.window]!, exchange: row.protocolFees / DAYS[row.window]! }] : []));
  const claim = day?.builderShare.value != null ? `Builder fees were ${pctText(day.builderShare.value)} of all fees paid on builder fills in the last 24 hours.` : undefined;

  return (
    <Panel
      id="builder-codes-fee-split"
      title="Fee split"
      suffix="fees paid on builder fills"
      capture={{ filename: "builder-codes-fee-split", claim }}
      figures={
        day &&
        view !== "both" && (
          <Figures>
            <Figure label="Total fees, 24h" value={usdText(day.totalFees)} sub="builder fee included" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Builder fees", tone: "hip3" }, { label: "Protocol fees: Hyperliquid's part and the market deployer's", tone: "muted" }, { label: charts ? "Per day: the total of the window over its days" : "Total fees include the builder fee" }]} />}
      emptyLabel="No fee was read"
      skeletonSize={3}
      {...state}
    >
      {charts ? (
        <ChartFill height={240}>
          {(height) => (
            <Bars
              height={height}
              from="start"
              label="Fees paid on builder fills per day over the last 30 days, 7 days and 24 hours, split between builders and the protocol"
              axisText={formatUsdAxis}
              slotText={(index) => WINDOW_TEXT[perDay[index].row.window]}
              valueText={(value) => `${usdText(value)} a day`}
              bars={perDay.map(({ row, builders, exchange }) => ({
                key: row.window,
                value: builders + exchange,
                parts: [
                  { value: builders, className: "fill-series-1" },
                  { value: exchange, className: "fill-border-strong" },
                ],
              }))}
              tip={(index) => {
                const { row, builders, exchange } = perDay[index];
                return (
                  <>
                    <TipTitle>{`Last ${WINDOW_TEXT[row.window]}, per day`}</TipTitle>
                    <TipLine>
                      <TipFigure label="Builder fees" value={usdText(builders)} />
                      <TipFigure label="Protocol fees" value={usdText(exchange)} />
                    </TipLine>
                    <TipLine>
                      <TipFigure label="Builder share" value={row.builderShare.value === null ? "not known" : pctText(row.builderShare.value)} />
                      <TipFigure label="Total of the window" value={usdText(row.totalFees)} />
                    </TipLine>
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Fees paid on builder fills, split between builders and the protocol" columns={columns} rows={rows} rowId={(row) => row.window} rowHeight={38} captureRows={3} />
        </div>
      )}
    </Panel>
  );
}
