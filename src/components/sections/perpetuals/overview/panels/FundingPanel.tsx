"use client";

import { BreadthBar } from "@/components/socle/BreadthBar";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Spark } from "@/components/socle/Spark";
import type { SourceId } from "@/components/socle/sources";
import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import { formatBasisPoints, formatFundingYearPercent, formatPct, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FundingBlock, MarketRow, PerpsOverview, PerpsSeries } from "@/services/perps";
import { doorToTab, marketHref, marketText } from "../../shared/labels";
import { fundingLine } from "../series";
import { useBlockPanel } from "../../shared/useBlockPanel";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hyperliquid"];
const pick = (overview: PerpsOverview) => overview.funding;
const isEmpty = (data: FundingBlock) => data.all.markets === 0;

/** Funding is not a direction: no up or down colour, only the sign. */
function columns(heading: string, series: PerpsSeries | null): DataTableColumn<MarketRow>[] {
  return [
    { id: "market", header: heading, width: "minmax(0,1fr)", cell: (m) => <MarketName id={m.id} href={marketHref(m.id)} /> },
    { id: "spark", header: "7d", width: "48px", cell: (m) => <Spark values={fundingLine(series, m.id)} zeroLine label={`${marketText(m.id)} 7 day funding`} /> },
    { id: "year", header: "Per year", width: "minmax(64px,auto)", numeric: true, cell: (m) => formatFundingYearPercent(m.fundingYr) },
  ];
}

function FundingTip({ row }: { row: MarketRow }) {
  return (
    <>
      <TipTitle>{marketText(row.id)}</TipTitle>
      <TipLine>
        <TipFigure label="Hourly" value={formatPct(row.fundingRate, { signed: true, decimals: 4 })} />
        {row.premium !== null && <TipFigure label="Premium" value={`${formatBasisPoints(row.premium)} bp`} />}
        <TipFigure label="Open interest" value={formatUsdFigure(row.oiUsd)} />
      </TipLine>
    </>
  );
}

/** O3, "Funding": the open interest weighted median (or average) rate per year, who pays whom, and the five highest and lowest rates. */
export function FundingPanel({ read, series }: { read: OverviewRead; series: PerpsSeries | null }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const funding = read.data?.funding.data ?? null;
  const stats = funding?.all.stats ?? null;
  const flip = stats?.headKind === "med";
  const influencer = stats?.influencer ?? null;

  return (
    <Panel
      id="perps-funding"
      title="Funding"
      suffix="annualized"
      capture={{
        filename: "funding",
        claim: stats && stats.med !== null && stats.avg !== null ? `Weighted by open interest, the median funding rate is ${formatFundingYearPercent(stats.med)} a year; the average is ${formatFundingYearPercent(stats.avg)}.` : undefined,
      }}
      figures={
        funding &&
        stats && (
          <Figures>
            <Figure label={flip ? "Median" : "Average"} value={formatFundingYearPercent(stats.head)} sub="open interest weighted" />
            <Figure
              label={flip ? "Average" : "Median"}
              value={formatFundingYearPercent(flip ? stats.avg : stats.med)}
              sub={flip && influencer ? `${formatFundingYearPercent(influencer.without)} without ${marketText(influencer.id)}` : undefined}
              size="sm"
            />
            <Figure label="Next payment" value={<>{formatUtcClock(funding.nextPaymentAt)}&nbsp;<span className="font-sans text-[12px] font-normal text-text-secondary">UTC</span></>} sub="every hour" size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: `${formatUsdAxis(funding?.floorUsd ?? 1e6)}+ open interest` }, { label: "7d: hourly funding" }]} />}
      door={doorToTab("Funding")}
      skeleton="rows"
      skeletonSize={10}
      reserveHeight={360}
      {...state}
    >
      {funding && (
        <>
          <BreadthBar left={{ label: "longs pay", count: funding.longsPay, tone: "native" }} right={{ label: "shorts pay", count: funding.shortsPay, tone: "muted" }} />
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 max-[1400px]:grid-cols-1">
            <DataTable caption="Highest funding" columns={columns("Highest", series)} rows={funding.highest} rowId={(m) => m.id} rowHeight={30} rowTip={(m) => <FundingTip row={m} />} />
            <DataTable caption="Lowest funding" columns={columns("Lowest", series)} rows={funding.lowest} rowId={(m) => m.id} rowHeight={30} rowTip={(m) => <FundingTip row={m} />} />
          </div>
        </>
      )}
    </Panel>
  );
}
