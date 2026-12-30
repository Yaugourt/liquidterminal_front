"use client";

import { PageSection } from "@/components/common";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { DayBars } from "../charts/DayBars";
import { LineChart } from "../charts/LineChart";
import { DataTable } from "../DataTable";
import { MarketName } from "../DexTag";
import { Panel } from "../Panel";
import { PanelBoard, type BoardPanel, type BoardRow } from "../PanelBoard";
import { ChartFill, ChartPart, TablePart, useViewRows } from "../PanelView";
import { PanelViewSwitch } from "../PanelViewSwitch";
import { Ribbon, RibbonCell } from "../Ribbon";
import { TipFigure, TipTitle } from "../RowTip";
import { DemoGroup } from "./DemoGroup";
import { DEMO_MARKETS, DEMO_READ_AT, DEMO_SOURCE, demoSeries } from "./panel-demo-data";

const DAY_MS = 86_400_000;
const FOOT = { source: DEMO_SOURCE, readAt: DEMO_READ_AT, status: "ready", capture: false } as const;
const days = (count: number) => Array.from({ length: count }, (_, index) => ({ day: new Date(DEMO_READ_AT - (count - index) * DAY_MS).toISOString().slice(0, 10), value: 3e6 + ((index * 7) % 11) * 2.4e5 }));

function Bars({ count = 30 }: { count?: number }) {
  return (
    <ChartFill height={200}>
      {(height) => (
        <DayBars
          label="Demo: a figure by day"
          height={height}
          slots={days(count)}
          tip={(slot) => (
            <>
              <TipTitle>{formatUtcDay(slot.day)}</TipTitle>
              <TipFigure label="Demo" value={formatUsdFigure(slot.value)} />
            </>
          )}
        />
      )}
    </ChartFill>
  );
}

function Line({ seed }: { seed: number }) {
  const values = demoSeries(seed, 0.05, [20, 23]);
  const text = (value: number | null) => (value === null ? "no reading" : value.toFixed(1));
  return (
    <ChartFill height={200}>
      {(height) => <LineChart label="Demo: a level by hour" height={height} values={values} marks={[{ index: 0, label: "Start" }, { index: 24, label: "Middle" }]} formatValue={(value) => value.toFixed(0)} scale="fit" gutter={40} tip={(index) => text(values[index])} describe={(index) => text(values[index])} />}
    </ChartFill>
  );
}

/** Six rows beside its neighbours, every one of them in Tables. */
function Markets({ wide = false }: { wide?: boolean }) {
  const count = useViewRows(6, DEMO_MARKETS.length);
  return (
    <DataTable
      caption="Demo markets"
      rowHeight={30}
      rows={DEMO_MARKETS.slice(0, count)}
      rowId={(row) => row.id}
      columns={[
        { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.id} /> },
        { id: "volume", header: "Volume", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.volume) },
        ...(wide ? [{ id: "oi", header: "Open interest", width: "auto", numeric: true, cell: (row: (typeof DEMO_MARKETS)[number]) => formatUsdFigure(row.openInterest) }] : []),
        { id: "change", header: "24h", width: "auto", numeric: true, cell: (row) => formatPct(row.change24h, { signed: true, decimals: 2 }) },
      ]}
    />
  );
}

/** A chart of the demo: a line when it has a `seed`, else bars, 30 days of them or `count`. */
const chart = (key: string, size: BoardPanel["size"], title: string, seed?: number, count?: number): BoardPanel => ({
  key,
  kind: "chart",
  size,
  node: (
    <Panel id={`views-${key}`} title={title} suffix={size} {...FOOT}>
      {seed === undefined ? <Bars count={count} /> : <Line seed={seed} />}
    </Panel>
  ),
});

const ROWS: readonly BoardRow[] = [
  {
    panels: [
      {
        key: "ribbon",
        kind: "figures",
        node: (
          <Panel id="views-ribbon" title="Figures" suffix="in every view" flush {...FOOT}>
            <Ribbon count={3}>
              <RibbonCell label="Volume" value="$18.84B" />
              <RibbonCell label="Open interest" value="$10.02B" />
              <RibbonCell label="Markets" value="354" />
            </Ribbon>
          </Panel>
        ),
      },
    ],
  },
  {
    variant: "main-side",
    panels: [
      chart("bars", "medium", "Chart"),
      {
        key: "small-table",
        kind: "table",
        size: "medium",
        node: (
          <Panel id="views-small-table" title="Table of three columns" suffix="medium" {...FOOT}>
            <Markets />
          </Panel>
        ),
      },
    ],
  },
  {
    variant: "full",
    panels: [
      {
        key: "mixed",
        kind: "mixed",
        size: "medium",
        node: (
          <Panel id="views-mixed" title="Chart and table in one panel" suffix="medium" {...FOOT}>
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <ChartPart>
                <Bars />
              </ChartPart>
              <TablePart>
                <Markets />
              </TablePart>
            </div>
          </Panel>
        ),
      },
    ],
  },
  { variant: "halves", panels: [chart("line-1", "small", "Chart", 3), chart("line-2", "small", "Chart", 5)] },
  { variant: "halves", panels: [chart("line-3", "small", "Chart", 8), chart("bars-90", "small", "Chart of 90 days", undefined, 90)] },
  {
    panels: [
      {
        key: "wide-table",
        kind: "table",
        node: (
          <Panel id="views-wide-table" title="Table" suffix="wide" {...FOOT}>
            <Markets wide />
          </Panel>
        ),
      },
    ],
  },
];

/** A page with charts and no table: Tables says it and offers the charts. */
const CHARTS_ONLY: readonly BoardRow[] = [{ variant: "halves", panels: [chart("alone-1", "medium", "Chart"), chart("alone-2", "medium", "Chart", 21)] }];

/** The three views of a section page: all panels, charts, tables (demo data, nothing is read). */
export function ViewsBlock() {
  return (
    <PageSection title="All panels, Charts, Tables" className="space-y-8">
      <DemoGroup title="The choice, as the header band draws it (?show=charts, ?show=tables)">
        <PanelViewSwitch />
      </DemoGroup>
      <DemoGroup title="A board: the panels of the view are laid out again, two or three a row by their size">
        <div data-demo="board" className="flex flex-col gap-[var(--page-gut)]">
          <PanelBoard rows={ROWS} />
        </div>
      </DemoGroup>
      <DemoGroup title="A page with no table: choose Tables">
        <div data-demo="board-charts-only" className="flex flex-col gap-[var(--page-gut)]">
          <PanelBoard rows={CHARTS_ONLY} />
        </div>
      </DemoGroup>
    </PageSection>
  );
}
