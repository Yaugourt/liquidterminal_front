"use client";

import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet, type ReportFinding } from "@/components/socle/ReportSheet";
import type { PositioningSeries } from "@/services/perps";
import type { Block, TradersExposure } from "@/services/traders";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { ReportFigure } from "../../../perpetuals/shared/report-parts";
import { countText, missingText, oldText, pctText, shortCountText, signedUsdText, stampText, usdText } from "../../shared/labels";
import { bookResult, DISTANCE_TEXT, historyEnds, historyMissingText, hourText, LEVERAGE_TEXT, marketResults, outsideBuckets } from "../model";
import { BucketTable } from "../panels/BucketTable";
import { EntryDots, useEntryLanes } from "../panels/EntryDots";
import { FundingKeys, FundingTable } from "../panels/FundingPanel";

/** Markets drawn in the Report; the screen has them all. */
const REPORT_MARKETS = 10;

/**
 * The Report of the Exposure: what the read wallets hold, as sentences about a group of top traders, never about the
 * market and never a signal. A chapter whose block was not read says so in one line.
 */
export function ExposureReport({ data, history, readAt }: { data: TradersExposure; history: Block<PositioningSeries> | null; readAt: number }) {
  const phone = useIsPhone();
  const g = data.glance.data;
  const lev = data.leverage.data;
  const margin = data.margin.data;
  const dist = data.distance.data;
  const markets = data.markets.data;
  const funding = data.funding.data;
  const liq = data.liquidated.data;
  const held = data.positions.data;
  const drawing = useEntryLanes(markets, held);
  const results = held ? marketResults(held.rows) : null;
  const ends = historyEnds(history?.data ?? null);
  const book = held && held.rows.length > 0 ? bookResult(held.rows) : null;
  const notRead = (what: string, block: Block<unknown>) => <p className="text-text-secondary">{missingText(what, block)}</p>;
  const short = liq && shortCountText(liq);
  const positions = g ? g.longPositions + g.shortPositions : 0;
  const value = g ? g.longValue + g.shortValue : 0;

  const findings: ReportFinding[] = [
    ...(g ? [{ id: "book", text: `${countText(g.withPosition)} of ${countText(g.addressesRead)} top-trader wallets read hold ${countText(positions)} open positions worth ${usdText(value)}, ${pctText(value > 0 ? g.longValue / value : null)} of it long.` }] : []),
    ...(dist ? [{ id: "distance", text: `Of ${countText(dist.counted + dist.noPrice + dist.above + dist.pastMark)} positions, ${countText(dist.noPrice)} have no liquidation price from Hyperliquid and ${countText(dist.above)} sit above 100% (indicative).` }] : []),
    ...(funding && funding.rows.length > 0 ? [{ id: "funding", text: `At the current funding rate the group ${funding.net >= 0 ? "receives" : "pays"} ${hourText(Math.abs(funding.net))} an hour.` }] : []),
    ...(liq ? [{ id: "liquidated", text: `${short ? "At least " : ""}${countText(liq.wallets)} wallets were liquidated on Hyperliquid in ${liq.hours} hours.` }] : []),
  ];

  return (
    <ReportSheet
      kicker="Traders"
      title="What a group of top traders holds"
      deck="The open positions of the wallets of the positioning cohort on native perpetual markets, by leverage, margin and distance to liquidation. Top traders, not the market: no signal and no direction."
      readAt={new Date(readAt)}
      findings={findings}
      sources={[
        { n: 1, label: "The data source, account states of the cohort wallets as Hyperliquid gives them, read by the positioning loop" },
        { n: 2, label: "Liquid Terminal API, liquidation table (liquidated wallets, 24 hours)" },
        ...(funding ? [{ n: 3, label: "Hyperliquid, current funding rate of the native markets" }] : []),
        ...(ends ? [{ n: funding ? 4 : 3, label: "Liquid Terminal API, hourly history of the cohort" }] : []),
      ]}
    >
      <ReportChapter id="book" n={1} subject="Open positions" title="The book read">
        {g ? (
          <p>{`${countText(g.addressesRead)} wallets were read (up to ${countText(g.cohortSize)} are picked), ${countText(g.withPosition)} with a position. They hold ${countText(g.longPositions)} long and ${countText(g.shortPositions)} short positions: ${usdText(g.longValue)} long and ${usdText(g.shortValue)} short.${g.largest ? ` The largest is a ${g.largest.side} on ${g.largest.coin}, ${usdText(g.largest.value)}.` : ""}${oldText(data.glance)}`}</p>
        ) : (
          notRead("The positions", data.glance)
        )}
      </ReportChapter>
      <ReportChapter
        id="entries"
        n={2}
        subject="Open positions"
        title="In profit since entry"
        figure={
          drawing &&
          held &&
          drawing.lanes.length > 0 && (
            <ReportFigure
              label="Figure 1"
              caption={`Open positions by the price move since their entry, ${countText(drawing.markets)} largest markets`}
              note={`One dot a position, its area the value; green is long, red is short; right of Entry the price moved in its favour, before leverage and funding. The tick is the average of the side.${drawing.past > 0 ? ` An open dot at the edge is a position past ${pctText(drawing.reach)} (${countText(drawing.past)} here).` : ""}`}
            >
              <EntryDots drawing={drawing} positions={held} />
            </ReportFigure>
          )
        }
      >
        {book ? (
          <p>{`${countText(book.winning)} of ${countText(book.read)} positions are in profit, ${pctText(book.winningShare)} of the value. Together they stand at ${signedUsdText(book.total)} unrealized${book.largest ? `; the largest single result is ${signedUsdText(book.largest.unrealizedPnl)}, on one ${book.largest.coin} ${book.largest.side}` : ""}.${oldText(data.positions)}`}</p>
        ) : (
          notRead("The entries", data.positions)
        )}
      </ReportChapter>
      <ReportChapter
        id="funding"
        n={3}
        subject="Native markets"
        title="Paid or paying to hold"
        figure={
          funding &&
          funding.rows.length > 0 && (
            <ReportFigure
              label="Figure 2"
              caption="Funding of the open positions in an hour, at the current rate"
              note={
                <span className="flex flex-wrap gap-x-4">
                  <FundingKeys data={funding} />
                </span>
              }
            >
              <FundingTable data={funding} />
            </ReportFigure>
          )
        }
      >
        {funding ? (
          <p>{`If the current rates held, the positions read would receive ${hourText(funding.received)} and pay ${hourText(-funding.paid)} an hour, on ${usdText(funding.value)} held. ${countText(funding.walletsReceiving)} wallets would receive and ${countText(funding.walletsPaying)} would pay, all their positions together. It is not the funding they paid: the rate changes every hour.${oldText(data.funding)}`}</p>
        ) : (
          notRead("The funding rates", data.funding)
        )}
      </ReportChapter>
      <ReportChapter
        id="leverage"
        n={4}
        subject="Open positions"
        title="Leverage and margin"
        figure={
          lev && (
            <ReportFigure label="Table 1" caption="Value held by leverage" note="Leverage as Hyperliquid gives it for each position.">
              <BucketTable caption="Open positions by leverage" head="Leverage" rows={lev.buckets.map((row) => ({ key: row.key, label: LEVERAGE_TEXT[row.key] ?? row.key, value: row.value, positions: row.positions }))} phone={phone} />
            </ReportFigure>
          )
        }
      >
        {lev ? (
          <p>
            {lev.median !== null && lev.weightedMedian !== null ? `The median leverage is ${lev.median}x when every position counts once, and ${lev.weightedMedian}x when positions weigh by their value.` : "No position is open."}
            {margin ? ` Cross margin holds ${usdText(margin.cross.value)} in ${countText(margin.cross.positions)} positions, isolated ${usdText(margin.isolated.value)} in ${countText(margin.isolated.positions)}.` : ""}
            {oldText(data.leverage)}
          </p>
        ) : (
          notRead("The leverage", data.leverage)
        )}
      </ReportChapter>
      <ReportChapter
        id="distance"
        n={5}
        subject="Open positions"
        title="Distance to liquidation"
        figure={
          dist && (
            <ReportFigure label="Table 2" caption="Value held by distance to liquidation" note="Distance from the mark of the same reading, on the side the position loses on, its own market moving alone. Shares are of every position in the table.">
              <BucketTable caption="Open positions by distance to liquidation" head="Distance" rows={[...dist.buckets.map((row) => ({ key: row.key, label: DISTANCE_TEXT[row.key] ?? row.key, value: row.value, positions: row.positions })), ...outsideBuckets(held?.rows ?? [])]} phone={phone} />
            </ReportFigure>
          )
        }
      >
        {dist ? (
          <p>
            {`${countText(dist.counted)} positions have a liquidation price within 100% of the mark.`}
            {` ${countText(dist.noPrice)} have no price from Hyperliquid and ${countText(dist.above)} are above 100%, which with cross margin is indicative only${held ? ": each has its own line in the table" : ""}.`}
            {` Each price supposes that its own market moves alone and that no margin is added. If every market moved at once, cross margin positions would be liquidated sooner: this Report does not estimate how much.`}
            {oldText(data.distance)}
          </p>
        ) : (
          notRead("The distances", data.distance)
        )}
      </ReportChapter>
      <ReportChapter
        id="markets"
        n={6}
        subject="Native markets"
        title="Exposure by market"
        figure={
          markets && (
            <ReportFigure label="Figure 3" caption={`The ${countText(Math.min(REPORT_MARKETS, markets.rows.length))} largest markets, long and short value`} note="Green is long, red is short, on one scale.">
              <RankBar
                caption="Largest markets by value held"
                head={["Market", "", "Value"]}
                rows={markets.rows.slice(0, REPORT_MARKETS).map((row) => ({
                  id: row.coin,
                  label: row.coin,
                  segments: [
                    { value: row.longValue, tone: "up" as const },
                    { value: row.shortValue, tone: "down" as const },
                  ],
                  value: usdText(row.value),
                }))}
              />
            </ReportFigure>
          )
        }
      >
        {markets ? (
          <p>{`${countText(markets.markets)} markets are held.${markets.largest ? ` The largest is ${markets.largest.coin} at ${usdText(markets.largest.value)}.` : ""}${markets.topTenShare !== null ? ` The ten largest hold ${pctText(markets.topTenShare)} of the value read.` : ""} ${countText(markets.singleAddress)} markets are held by one address only.${oldText(data.markets)}`}</p>
        ) : (
          notRead("The markets", data.markets)
        )}
      </ReportChapter>
      <ReportChapter id="liquidated" n={7} subject="All wallets" title="Liquidated wallets">
        {liq ? (
          <p>{`${countText(liq.wallets)} wallets were liquidated in ${liq.hours} hours (${countText(liq.walletsRepeat)} more than once): ${countText(liq.events)} events, ${countText(liq.longs)} of longs and ${countText(liq.shorts)} of shorts, ${usdText(liq.notional)} in all, the largest ${usdText(liq.largest)}. Counted from our liquidation table, at its own read time.${short ? ` ${short}.` : ""}${oldText(data.liquidated)}`}</p>
        ) : (
          notRead("The liquidations", data.liquidated)
        )}
      </ReportChapter>
      <ReportChapter id="results" n={8} subject="Open positions" title="Results by market">
        {results && (results.best[0] || results.worst.length > 0) ? (
          <p>
            {results.best[0] ? `The market with the largest unrealized gain for the group is ${results.best[0].coin} (${signedUsdText(results.best[0].result)}).` : "No market is in gain for the group."}
            {results.worst.length > 0 ? ` The largest unrealized loss is on ${results.worst[results.worst.length - 1].coin} (${signedUsdText(results.worst[results.worst.length - 1].result)}).` : ""} Since each entry and before funding: what was closed is not in it.{oldText(data.positions)}
          </p>
        ) : (
          notRead("The results of the open positions", data.positions)
        )}
      </ReportChapter>
      <ReportChapter id="history" n={9} subject="Hourly history" title="The group over time">
        {ends ? (
          <p>{`Between ${stampText(ends.from.at)} and ${stampText(ends.to.at)} the value held long went from ${usdText(ends.from.long)} to ${usdText(ends.to.long)}, and the value held short from ${usdText(ends.from.short)} to ${usdText(ends.to.short)}. The group is picked again at each reading, so a change can be a wallet that joined or left.${oldText(history, ends.to.at)}`}</p>
        ) : (
          <p className="text-text-secondary">{historyMissingText(history)}</p>
        )}
      </ReportChapter>
    </ReportSheet>
  );
}
