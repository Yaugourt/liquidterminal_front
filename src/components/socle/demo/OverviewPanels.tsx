"use client";

import { useState } from "react";
import {
  formatBasisPoints,
  formatCount,
  formatFundingYear,
  formatMarketPrice,
  formatPct,
  formatShare,
  formatUsdFigure,
} from "@/lib/formatters/numberFormatting";
import { BarCell } from "../RankBar";
import { BreadthBar } from "../BreadthBar";
import { DataTable, type DataTableColumn } from "../DataTable";
import { Figure, Figures } from "../Figure";
import { Legend } from "../Legend";
import { MarketName } from "../DexTag";
import { BellIcon, CameraIcon } from "../panel-icons";
import { Panel, usePanelContext } from "../Panel";
import type { PanelStatus } from "../panel-state";
import { PanelSegment } from "../PanelSegment";
import { PanelRow } from "../PanelRow";
import { PanelToolButton } from "../PanelToolButton";
import { Ribbon, RibbonCell } from "../Ribbon";
import { Spark } from "../Spark";
import {
  DEMO_CATEGORIES,
  DEMO_DEXES,
  DEMO_DROPS,
  DEMO_FUNDING_HIGH,
  DEMO_FUNDING_LOW,
  DEMO_GAINS,
  DEMO_MARKETS,
  DEMO_ORDER_COST,
  DEMO_READ_AT,
  DEMO_SOURCE,
  DEMO_SPARKS,
  type DemoFundingRow,
  type DemoMarket,
  type DemoMove,
} from "./panel-demo-data";

/** Stand-in of the alert bell: the real one arrives with the alerts. Same size and place. */
export function DemoBell() {
  return <PanelToolButton label="Create an alert" icon={<BellIcon />} />;
}

/** Stand-in of the Capture button: the real one arrives with the Capture. Disabled while the panel shows no data, like the real one. */
export function DemoCapture() {
  const panel = usePanelContext();
  return <PanelToolButton label="Capture this panel" icon={<CameraIcon />} text="Capture" disabled={!panel?.showsData} />;
}

interface OverviewPanelsProps {
  /** The status of panel number `index` of the overview (the state picker decides). */
  statusOf: (index: number) => PanelStatus;
  onRetry: () => void;
}

const isNative = (id: string) => !id.includes(":");
const tone = (id: string) => (isNative(id) ? ("native" as const) : ("hip3" as const));

function signTone(value: number) {
  return value < 0 ? "text-down" : value > 0 ? "text-up" : "";
}

/** A 24 h change cell: signed, 2 decimals, coloured by direction. */
const change = (value: number) => <span className={signTone(value)}>{formatPct(value, { signed: true, decimals: 2 })}</span>;

function moveColumns(heading: string): DataTableColumn<DemoMove>[] {
  return [
    { id: "market", header: heading, width: "minmax(0,1fr)", cell: (m) => <MarketName id={m.id} href="#" /> },
    { id: "spark", header: "7d", width: "48px", cell: (m) => <Spark values={m.series} label={`${m.id} 7 day price`} /> },
    { id: "change", header: "24h", width: "64px", numeric: true, cell: (m) => change(m.change24h) },
  ];
}

function fundingColumns(heading: string): DataTableColumn<DemoFundingRow>[] {
  return [
    { id: "market", header: heading, width: "minmax(0,1fr)", cell: (m) => <MarketName id={m.id} href="#" /> },
    { id: "spark", header: "7d", width: "48px", cell: (m) => <Spark values={m.series} zeroLine label={`${m.id} 7 day funding`} /> },
    { id: "year", header: "Per year", width: "64px", numeric: true, cell: (m) => formatFundingYear(m.funding) },
  ];
}

function marketColumns(measure: "volume" | "openInterest"): DataTableColumn<DemoMarket>[] {
  const max = Math.max(...DEMO_MARKETS.map((m) => m[measure]));
  return [
    { id: "market", header: "Market", width: "minmax(112px,0.9fr)", sortValue: (m) => m.id, cell: (m) => <MarketName id={m.id} href="#" /> },
    { id: "bar", header: "", width: "minmax(64px,2fr)", cell: (m) => <BarCell segments={[{ value: m[measure], tone: tone(m.id) }]} max={max} /> },
    { id: "volume", header: "24h volume", width: "84px", numeric: true, sortValue: (m) => m.volume, cell: (m) => formatUsdFigure(m.volume) },
    { id: "oi", header: "Open interest", width: "92px", numeric: true, sortValue: (m) => m.openInterest, cell: (m) => formatUsdFigure(m.openInterest) },
    { id: "cap", header: "Cap used", width: "76px", numeric: true, sortValue: (m) => m.capUsed, cell: (m) => (m.capUsed == null ? null : formatShare(m.capUsed, 1)) },
    { id: "price", header: "Price", width: "84px", numeric: true, sortValue: (m) => m.price, cell: (m) => formatMarketPrice(m.price) },
    { id: "change", header: "24h", width: "72px", numeric: true, sortValue: (m) => m.change24h, cell: (m) => change(m.change24h) },
    { id: "spark", header: "7d", width: "48px", cell: (m) => <Spark values={DEMO_SPARKS[m.id]} label={`${m.id} 7 day price`} /> },
    { id: "funding", header: "Funding · yr", width: "88px", numeric: true, sortValue: (m) => m.funding, cell: (m) => formatFundingYear(m.funding) },
    { id: "premium", header: "Premium · bp", width: "92px", numeric: true, sortValue: (m) => m.premium, cell: (m) => formatBasisPoints(m.premium) },
    { id: "leverage", header: "Max lev.", width: "64px", numeric: true, sortValue: (m) => m.maxLeverage, cell: (m) => `${m.maxLeverage}x` },
  ];
}

/**
 * The first rows of the Perpetuals overview, drawn with the socle pieces and
 * the demo data of the mockup: the ribbon, two panels of figures and lists, the
 * dense table and three compact tables. `statusOf` lets the page switch every
 * panel's state to look at them.
 */
export function OverviewPanels({ statusOf, onRetry }: OverviewPanelsProps) {
  const [measure, setMeasure] = useState<"volume" | "openInterest">("volume");
  const common = (index: number) => ({ source: DEMO_SOURCE, readAt: DEMO_READ_AT, status: statusOf(index), onRetry, capture: <DemoCapture /> });
  const door = (label: string) => ({ label, href: "/socle" });

  return (
    <div className="flex flex-col gap-[var(--page-gut)]">
      <PanelRow variant="full">
        <Panel id="demo-ribbon" title="Perps at a glance" suffix="24h" flush skeleton="kpis" {...common(0)}>
          <Ribbon count={5}>
            <RibbonCell
              label="Volume"
              href="/socle"
              value="$18.84B"
              split={[{ value: 12.53, tone: "native" }, { value: 6.31, tone: "hip3" }]}
              lines={[
                { label: "Native", value: "$12.53B", share: "66%" },
                { label: "HIP-3", value: "$6.31B", share: "34%" },
              ]}
            />
            <RibbonCell
              label="Open interest"
              href="/socle"
              value="$10.02B"
              split={[{ value: 5.72, tone: "native" }, { value: 4.29, tone: "hip3" }]}
              lines={[
                { label: "Native", value: "$5.72B", share: "57%" },
                { label: "HIP-3", value: "$4.29B", share: "43%" },
              ]}
            />
            <RibbonCell
              label="Tradable markets"
              href="/socle"
              value="354"
              split={[{ value: 179, tone: "native" }, { value: 175, tone: "hip3" }]}
              lines={[
                { label: "Native", value: "179", share: "51%" },
                { label: "HIP-3", value: "175", share: "49%" },
              ]}
            />
            <RibbonCell
              label="Liquidated"
              href="/socle"
              value="$469.8M"
              split={[{ value: 430.2, tone: "down" }, { value: 39.6, tone: "up" }]}
              lines={[
                { label: "Longs", value: "$430.2M", share: "92%" },
                { label: "Shorts", value: "$39.6M", share: "8%" },
              ]}
            />
            <RibbonCell
              label="TWAPs started"
              value={formatCount(15892)}
              lines={[
                { label: "Errors", value: formatCount(11944), share: "75%" },
                { label: "Executed", value: "$449.0M" },
              ]}
            />
          </Ribbon>
        </Panel>
      </PanelRow>

      <PanelRow variant="halves">
        <Panel
          id="demo-moves"
          title="Price moves"
          suffix="24h"
          figures={
            <Figures>
              <Figure label="Average move" value="-6.47%" sub="volume weighted" tone="down" />
              <Figure label="Native" value="-6.50%" sub="69 markets" size="sm" tone="down" />
              <Figure label="HIP-3" value="-6.40%" sub="93 markets" size="sm" tone="down" />
            </Figures>
          }
          legend={<Legend items={[{ label: "$1M+ volume" }, { label: "7d: hourly price" }]} />}
          door={door("Markets")}
          {...common(1)}
        >
          <BreadthBar left={{ label: "up", count: 13, tone: "up" }} right={{ label: "down", count: 149, tone: "down" }} />
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 max-[1400px]:grid-cols-1">
            <DataTable caption="Largest gains" columns={moveColumns("Largest gains")} rows={DEMO_GAINS} rowId={(m) => m.id} rowHeight={30} />
            <DataTable caption="Largest drops" columns={moveColumns("Largest drops")} rows={DEMO_DROPS} rowId={(m) => m.id} rowHeight={30} />
          </div>
        </Panel>
        <Panel
          id="demo-funding"
          title="Funding"
          suffix="annualized"
          figures={
            <Figures>
              <Figure label="Median" value="+1.4%" sub="open interest weighted" />
              <Figure label="Average" value="-2.5%" sub="+0.4% without SOXL xyz" size="sm" />
              <Figure label="Next payment" value="10:00 UTC" sub="every hour" size="sm" />
            </Figures>
          }
          legend={<Legend items={[{ label: "$1M+ open interest" }, { label: "7d: hourly funding" }]} />}
          door={door("Funding")}
          {...common(2)}
        >
          <BreadthBar left={{ label: "longs pay", count: 237, tone: "native" }} right={{ label: "shorts pay", count: 116, tone: "muted" }} />
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 max-[1400px]:grid-cols-1">
            <DataTable caption="Highest funding" columns={fundingColumns("Highest")} rows={DEMO_FUNDING_HIGH} rowId={(m) => m.id} rowHeight={30} />
            <DataTable caption="Lowest funding" columns={fundingColumns("Lowest")} rows={DEMO_FUNDING_LOW} rowId={(m) => m.id} rowHeight={30} />
          </div>
        </Panel>
      </PanelRow>

      <PanelRow variant="full">
        <Panel
          id="demo-largest"
          title="Largest markets"
          suffix="24h"
          control={
            <PanelSegment
              label="Measure"
              options={[
                { value: "volume", label: "Volume" },
                { value: "openInterest", label: "OI" },
              ]}
              value={measure}
              onChange={setMeasure}
            />
          }
          legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, { label: "7d: hourly price" }, { label: "Cap used: HIP-3 caps" }]} />}
          door={door("Markets")}
          reserveHeight={420}
          {...common(3)}
        >
          <DataTable
            caption="Largest perpetual markets"
            columns={marketColumns(measure)}
            rows={DEMO_MARKETS}
            rowId={(m) => m.id}
            defaultSort={{ column: "volume", direction: "desc" }}
            pageSize={10}
          />
        </Panel>
      </PanelRow>

      <PanelRow variant="thirds">
        <Panel
          id="demo-categories"
          title="By category"
          suffix="24h"
          figures={
            <Figures>
              <Figure label="Outside crypto" value="$6.30B" sub="33% of volume" />
              <Figure label="Largest" value="Stocks" sub="$4.01B" size="sm" word />
            </Figures>
          }
          legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }]} />}
          door={door("Markets")}
          {...common(4)}
        >
          <DataTable
            caption="Volume by category"
            rowHeight={28}
            rowId={(c) => c.name}
            rows={DEMO_CATEGORIES}
            columns={[
              { id: "name", header: "Category", width: "minmax(0,auto)", cell: (c) => c.name },
              { id: "bar", header: "", width: "minmax(32px,1fr)", cell: (c) => <BarCell segments={[{ value: c.volume, tone: c.tone }]} max={12.54e9} /> },
              { id: "volume", header: "Volume", width: "auto", numeric: true, cell: (c) => formatUsdFigure(c.volume) },
              { id: "share", header: "Share", width: "40px", numeric: true, cell: (c) => <span className="text-[12px] text-text-secondary">{formatShare(c.share, 1)}</span> },
            ]}
          />
        </Panel>
        <Panel
          id="demo-dexes"
          title="By DEX"
          suffix="24h"
          figures={
            <Figures>
              <Figure label="Active HIP-3 DEXs" value="4" sub="6 halted" />
              <Figure label="xyz share" value="98%" sub="of HIP-3 volume" size="sm" />
            </Figures>
          }
          door={door("HIP-3")}
          {...common(5)}
        >
          <DataTable
            caption="Volume by DEX"
            rowHeight={28}
            rowId={(d) => d.name}
            rows={DEMO_DEXES}
            columns={[
              {
                id: "dex",
                header: "DEX",
                width: "minmax(0,1fr)",
                cell: (d) => (
                  <span className="flex min-w-0 flex-col leading-4">
                    <span className="truncate">{d.name}</span>
                    <small className="truncate text-[12px] text-text-tertiary">{d.full}</small>
                  </span>
                ),
              },
              { id: "volume", header: "Volume", width: "auto", numeric: true, cell: (d) => formatUsdFigure(d.volume) },
              { id: "oi", header: "OI", width: "auto", numeric: true, cell: (d) => formatUsdFigure(d.openInterest) },
              { id: "markets", header: "Markets", width: "auto", numeric: true, cell: (d) => formatCount(d.markets) },
            ]}
          />
        </Panel>
        <Panel
          id="demo-order-cost"
          title="Market order cost"
          suffix="bp"
          figures={
            <Figures>
              <Figure label="BTC · $1M" value={formatBasisPoints(0.000111, { decimals: 2, signed: false })} sub="basis points" />
              <Figure label="Highest · $1M" value="27.58" sub="ANT xyz" size="sm" />
            </Figures>
          }
          legend={<Legend items={[{ label: "Current hour · 40 min" }]} />}
          door={door("Liquidity")}
          {...common(6)}
        >
          <DataTable
            caption="Order cost by size"
            rowHeight={28}
            rowId={(r) => r.id}
            rows={DEMO_ORDER_COST}
            columns={[
              { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (r) => <MarketName id={r.id} href="#" /> },
              { id: "c10k", header: "$10K", width: "auto", numeric: true, cell: (r) => formatBasisPoints(r.cost10k / 1e4, { decimals: 2, signed: false }) },
              { id: "c100k", header: "$100K", width: "auto", numeric: true, cell: (r) => formatBasisPoints(r.cost100k / 1e4, { decimals: 2, signed: false }) },
              { id: "c1m", header: "$1M", width: "auto", numeric: true, cell: (r) => formatBasisPoints(r.cost1m / 1e4, { decimals: 2, signed: false }) },
            ]}
          />
        </Panel>
      </PanelRow>
    </div>
  );
}

