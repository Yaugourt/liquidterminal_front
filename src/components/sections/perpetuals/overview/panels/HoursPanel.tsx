"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { PanelSelect } from "@/components/socle/PanelSelect";
import type { SourceId } from "@/components/socle/sources";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsSeries } from "@/services/perps";
import { marketText } from "../../shared/labels";
import type { ReadState } from "../../shared/read";
import { HOURS_DAYS, HOURS_NEAR, HOURS_WINDOW, hourMarkets, hoursOfMarket, hourText, nearText } from "../hours";
import { HoursDots, HoursLegend } from "./HoursDots";

/** The hourly candles come from HypeDexer, and from Hyperliquid for a market it has no candle for. */
const SOURCE: readonly SourceId[] = ["hypedexer", "hyperliquid"];

/** "Hours of activity": at which UTC hours one market trades the most, for a market of the page's lists. No read of its own. */
export function HoursPanel({ read }: { read: ReadState<PerpsSeries> }) {
  const [picked, setPicked] = useState("BTC");
  const markets = useMemo(() => hourMarkets(read.data), [read.data]);
  const market = markets.includes(picked) ? picked : markets[0];
  const hours = useMemo(() => (market ? hoursOfMarket(read.data, market) : null), [read.data, market]);
  const name = market ? marketText(market) : "";
  const status = !read.data ? (read.hasError && !read.isLoading ? "error" : "loading") : !hours ? "empty" : read.isStale ? "stale" : "ready";

  return (
    <Panel
      id="perps-hours"
      title="Hours of activity"
      suffix={`${HOURS_DAYS} days`}
      control={market && <PanelSelect label="Market" value={market} onChange={setPicked} options={markets.map((id) => ({ value: id, label: marketText(id) }))} />}
      capture={{
        filename: "perps-hours-of-activity",
        claim: hours?.busiest ? `Over ${HOURS_DAYS} days, the hourly volume of ${name} had its highest median at ${hourText(hours.busiest.hour)} UTC: ${formatUsdFigure(hours.busiest.median)} (estimate). ${nearText(hours)}` : undefined,
      }}
      figures={
        hours && (
          <Figures>
            {hours.busiest && <Figure label="Highest median" value={`${hourText(hours.busiest.hour)} UTC`} sub={`${formatUsdFigure(hours.busiest.median)} in the hour`} />}
            {hours.quietest && <Figure label="Lowest median" value={`${hourText(hours.quietest.hour)} UTC`} sub={`${formatUsdFigure(hours.quietest.median)} in the hour`} size="sm" />}
            {hours.busiest && <Figure label="Close to the highest" value={formatCount(hours.near.length)} sub={`hours within ${Math.round(HOURS_NEAR * 100)}%`} size="sm" />}
            <Figure label="Hours read" value={`${formatCount(hours.present)} of ${HOURS_WINDOW}`} size="sm" />
          </Figures>
        )
      }
      legend={hours && <HoursLegend hours={hours} />}
      source={SOURCE}
      readAt={hours?.readAt ?? null}
      status={status}
      onRetry={read.refetch}
      skeleton="block"
      reserveHeight={524}
    >
      {hours && <HoursDots name={name} hours={hours} />}
    </Panel>
  );
}
