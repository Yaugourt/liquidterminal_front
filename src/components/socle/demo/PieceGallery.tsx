"use client";

import { useState, type ReactNode } from "react";
import {
  formatBasisPoints,
  formatCount,
  formatFundingYear,
  formatMarketPrice,
  formatPct,
  formatShare,
  formatUsdFigure,
} from "@/lib/formatters/numberFormatting";
import { BreadthBar } from "../BreadthBar";
import { DataTable } from "../DataTable";
import { DexTag, MarketName } from "../DexTag";
import { DoorLink } from "../DoorLink";
import { Figure, Figures } from "../Figure";
import { Legend } from "../Legend";
import { BellIcon, CameraIcon } from "../panel-icons";
import { Panel } from "../Panel";
import { PanelSegment } from "../PanelSegment";
import { PanelToolButton } from "../PanelToolButton";
import { RankBar } from "../RankBar";
import { Spark } from "../Spark";
import { SplitBar } from "../SplitBar";
import { TWO_SOURCES, DEMO_READ_AT, DEMO_SOURCE, demoSeries } from "./panel-demo-data";
import { DemoGroup } from "./DemoGroup";

/** One row of the format table: what it is for, the call, the output. */
const FORMAT_ROWS: ReadonlyArray<{ use: string; call: string; output: () => string }> = [
  { use: "Amount, billions", call: "formatUsdFigure(18.84e9)", output: () => formatUsdFigure(18.84e9) },
  { use: "Amount, 10M and up", call: "formatUsdFigure(430.2e6)", output: () => formatUsdFigure(430.2e6) },
  { use: "Amount, under 10M", call: "formatUsdFigure(6.73e6)", output: () => formatUsdFigure(6.73e6) },
  { use: "Amount, thousands", call: "formatUsdFigure(205e3)", output: () => formatUsdFigure(205e3) },
  { use: "Signed amount", call: "formatUsdFigure(27.5e6, { signed: true })", output: () => formatUsdFigure(27.5e6, { signed: true }) },
  { use: "Share", call: "formatShare(34, 100)", output: () => formatShare(34, 100) },
  { use: "Share under 1", call: "formatShare(0.2, 100)", output: () => formatShare(0.2, 100) },
  { use: "Change, always signed", call: "formatPct(-0.0646, { signed: true, decimals: 2 })", output: () => formatPct(-0.0646, { signed: true, decimals: 2 }) },
  { use: "Funding per year", call: "formatFundingYear(0.0000125)", output: () => formatFundingYear(0.0000125) },
  { use: "Premium, basis points", call: "formatBasisPoints(0.00346)", output: () => formatBasisPoints(0.00346) },
  { use: "Cost, basis points", call: "formatBasisPoints(0.000111, { decimals: 2, signed: false })", output: () => formatBasisPoints(0.000111, { decimals: 2, signed: false }) },
  { use: "Price over 10,000", call: "formatMarketPrice(58004.4)", output: () => formatMarketPrice(58004.4) },
  { use: "Price over 100", call: "formatMarketPrice(128.543)", output: () => formatMarketPrice(128.543) },
  { use: "Price over 1", call: "formatMarketPrice(25.3131)", output: () => formatMarketPrice(25.3131) },
  { use: "Price under 1", call: "formatMarketPrice(0.282481)", output: () => formatMarketPrice(0.282481) },
  { use: "Count", call: "formatCount(35662)", output: () => formatCount(35662) },
  { use: "Absent value", call: "formatUsdFigure(null)", output: () => JSON.stringify(formatUsdFigure(null)) },
];

function Sample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-panel bg-surface p-4">
      <p className="text-[12px] text-text-tertiary">{label}</p>
      {children}
    </div>
  );
}

/** Every piece of the data panels on its own, and the table of formats with their real output. */
export function PieceGallery() {
  const [scope, setScope] = useState<"all" | "native" | "hip3">("all");
  const [bellOn, setBellOn] = useState(false);
  return (
    <div className="space-y-8">
      <DemoGroup title="Figures, split bars, breadth, sparklines">
        <div className="grid grid-cols-3 gap-[var(--page-gut)] max-[1180px]:grid-cols-1">
          <Sample label="Figures: head (22 px), secondary (16 px), a direction, a word">
            <Figures>
              <Figure label="Net bought" value="+$122.6M" sub="3,229 orders" tone="up" />
              <Figure label="Sold" value="$122.7M" sub="251 markets" size="sm" />
              <Figure label="Largest" value="Stocks" sub="$4.01B" size="sm" word />
            </Figures>
          </Sample>
          <Sample label="SplitBar: native / HIP-3, then longs / shorts, then a whole of zero (empty slot)">
            <SplitBar parts={[{ value: 12.53, tone: "native" }, { value: 6.31, tone: "hip3" }]} />
            <SplitBar parts={[{ value: 430.2, tone: "down" }, { value: 39.6, tone: "up" }]} />
            <SplitBar parts={[{ value: 0, tone: "native" }, { value: 0, tone: "hip3" }]} />
          </Sample>
          <Sample label="BreadthBar: a two-sided count over its bar">
            <BreadthBar left={{ label: "up", count: 13, tone: "up" }} right={{ label: "down", count: 149, tone: "down" }} />
          </Sample>
          <Sample label="Spark 48 x 18: a line, a line with a gap, a line crossing zero, too few points (nothing drawn)">
            <div className="flex items-center gap-6">
              <Spark values={demoSeries(5, 0.05)} label="Rising series" />
              <Spark values={demoSeries(6, -0.05, [18, 24])} label="Series with a gap" />
              <Spark values={[2, 1, -1, -2, 1, 2, -1, 1]} zeroLine label="Series crossing zero" />
              <Spark values={[3, null, null]} label="Not enough points" />
            </div>
          </Sample>
          <Sample label="RankBar: one value per row, bars on one scale">
            <RankBar
              caption="Demo ranking"
              head={["Market", "", "Volume", "Share"]}
              rowHeight={28}
              rows={[
                { id: "a", label: <MarketName id="BTC" />, segments: [{ value: 7.43, tone: "native" }], value: "$7.43B", share: "40%" },
                { id: "b", label: <MarketName id="xyz:XYZ100" />, segments: [{ value: 1.14, tone: "hip3" }], value: "$1.14B", share: "6%" },
              ]}
            />
          </Sample>
          <Sample label="Names: native, HIP-3 with its DEX tag, as a link (underline on hover), the tag alone">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <MarketName id="BTC" />
              <MarketName id="xyz:SP500" />
              <MarketName id="xyz:SOXL" href="/socle" />
              <DexTag>xyz</DexTag>
            </div>
          </Sample>
        </div>
      </DemoGroup>

      <DemoGroup title="Controls of the head, door, legend">
        <div className="grid grid-cols-3 gap-[var(--page-gut)] max-[1180px]:grid-cols-1">
          <Sample label="PanelSegment">
            <PanelSegment
              label="Scope"
              options={[
                { value: "all", label: "All" },
                { value: "native", label: "Native" },
                { value: "hip3", label: "HIP-3" },
              ]}
              value={scope}
              onChange={setScope}
            />
          </Sample>
          <Sample label="Tools: bell off, bell on, Capture, Capture disabled">
            <div className="flex items-center gap-2">
              <PanelToolButton label="Create an alert" icon={<BellIcon />} pressed={bellOn} onClick={() => setBellOn((on) => !on)} />
              <PanelToolButton label="Alert is on" icon={<BellIcon />} pressed />
              <PanelToolButton label="Capture this panel" icon={<CameraIcon />} text="Capture" />
              <PanelToolButton label="Capture this panel" icon={<CameraIcon />} text="Capture" disabled />
            </div>
          </Sample>
          <Sample label="Legend, then the door at the right of the same row">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] leading-4 text-text-secondary">
              <Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, { label: "Second series", tone: "second" }, { label: "The rest", tone: "grey" }, { label: "$1M+ volume" }]} />
              <DoorLink label="Markets" href="/socle" className="ml-auto" />
            </div>
          </Sample>
        </div>
      </DemoGroup>

      <DemoGroup title="Foot: one source, two sources, live (the sources of a real read, for the form only)">
        <div className="grid grid-cols-3 gap-[var(--page-gut)] max-[1180px]:grid-cols-1">
          <Panel id="demo-foot-one" title="One source" source={DEMO_SOURCE} readAt={DEMO_READ_AT} status="ready" reserveHeight={48}>
            {null}
          </Panel>
          <Panel id="demo-foot-two" title="Two sources" source={TWO_SOURCES} readAt={DEMO_READ_AT} status="ready" reserveHeight={48}>
            {null}
          </Panel>
          <Panel id="demo-foot-live" title="Live" source={DEMO_SOURCE} readAt={DEMO_READ_AT} status="ready" live reserveHeight={48}>
            {null}
          </Panel>
        </div>
      </DemoGroup>

      <DemoGroup title="Formats: the call and what it prints (numberFormatting.ts)">
        <Panel id="demo-formats" title="Formats" source={DEMO_SOURCE} readAt={DEMO_READ_AT} status="ready">
          <DataTable
            caption="Formats of the data panels"
            rowHeight={28}
            rowId={(row) => row.call}
            rows={FORMAT_ROWS}
            columns={[
              { id: "use", header: "For", width: "minmax(140px,0.6fr)", cell: (row) => <span className="text-text-secondary">{row.use}</span> },
              { id: "call", header: "Call", width: "minmax(260px,1.6fr)", cell: (row) => <code className="mono text-[12px] text-text-tertiary">{row.call}</code> },
              { id: "output", header: "Prints", width: "96px", numeric: true, cell: (row) => row.output() },
            ]}
          />
        </Panel>
      </DemoGroup>
    </div>
  );
}
