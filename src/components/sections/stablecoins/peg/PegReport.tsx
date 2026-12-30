"use client";

import { useMemo } from "react";
import { useStablePegHours, type DepthSides, type StablePeg } from "@/services/stable";
import { gapBands, tradedDays } from "../shared/charts-model";
import { costText, countText, dayText, depthText, gapWords, plural, RANGE_WORDS, REQUIREMENT, shareText, sizeText, usdText } from "../shared/format";
import { FEW_CLOSES, GapBandsChart } from "../shared/panels/GapPanel";
import { TradedDaysChart } from "../shared/panels/TradedPanel";
import { ReportFigure } from "../../perpetuals/shared/report-parts";
import { ChapterTable, StableReport, stableSources, type StableChapter } from "../shared/report";
import { DEVIATION_COLUMNS, deviationRows } from "../shared/deviation-rows";
import { SYMBOL_INK } from "../supply/panels";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { costReportColumns, hoursColumns, pairReportColumns, tradingColumns, verdict } from "./columns";
import { hourText, tradingHours } from "./hours";

/** The side of a book that holds less, inside a band. */
const smallerSide = ({ bid, ask }: DepthSides) => (ask.usd < bid.usd ? ask : bid);
const inkOf = (symbol: string) => (symbol === "USDT0" || symbol === "USDE" ? SYMBOL_INK[symbol] : "grey");

export function PegReport({ data, onRetry }: { data: StablePeg; onRetry: () => void }) {
  const sources = stableSources();
  const history = useStablePegHours().data?.deviation ?? null;
  const hours = useMemo(() => tradingHours(history?.data?.rows.find((row) => row.symbol === "USDT0")), [history]);
  const chapters: StableChapter[] = [];
  const { glance, books, deviation, trading } = data;
  const pairs = books.data?.rows.filter((row) => !row.thin) ?? [];
  let n = 0;
  const soldFirst = pairs.flatMap((row) => { const order = row.sell[0]; return order && order.bp !== null ? [{ row, bp: order.bp, size: sizeText(order.orderUsd) }] : []; });
  const windows = deviation.data?.rows.flatMap((row) => (row.windows["14d"] ? [{ row, w: row.windows["14d"] }] : [])) ?? [];
  // The drawings of the head come first; the ones beside a chapter are numbered after them.
  let drawn = (pairs.length > 0 ? 1 : 0) + (soldFirst.length > 0 ? 1 : 0) + (windows.length > 0 ? 1 : 0);

  if (pairs.length > 0) {
    const thin = (books.data?.rows.length ?? 0) - pairs.length;
    const orders = pairs[0].sell.map((order) => order.orderUsd);
    chapters.push({
      id: "pairs",
      subject: "Pairs now",
      title: `${pairs.map((row) => `${row.symbol} ${row.gapBp === null ? "has no mid" : `sits ${gapWords(row.gapBp)}`}`).join(", ")}.`,
      text: `The mid of the order book against USDC. ${pairs.map((row) => `${row.symbol}: the $100K a side within 0.2% is ${verdict(row.within20bp)}, the $1M within 1% is ${verdict(row.within100bp)}`).join(". ")}.${thin > 0 ? ` ${plural(thin, "other pair")} of stablecoins that are not counted ${thin === 1 ? "is" : "are"} left out: ${thin === 1 ? "its book is" : "their books are"} thin.` : ""}`,
      figure: <ChapterTable n={++n} caption="The order books of the counted stablecoins" note={`≥ is a floor: the 20 levels read stop before the edge. ${sources.cite("books", "order books", books)}`} columns={pairReportColumns} rows={pairs} rowId={(row) => row.coin} />,
    });
    chapters.push({
      id: "costs",
      subject: "What an order costs",
      title: `${pairs.map((row) => { const order = row.sell[1]; return order?.bp == null ? `The levels read do not fill a sale of ${row.symbol}` : `Selling ${sizeText(order.orderUsd)} of ${row.symbol} costs ${costText(order.bp)} bp`; }).join(". ")}.`,
      text: "The order walks the levels from the best price. When the levels read hold less than the order there is no figure.",
      figure: <ChapterTable n={++n} caption="Cost of an order, in basis points of the mid" note={sources.cite("books", "order books", books)} columns={costReportColumns(orders)} rows={pairs.flatMap((row) => [{ ...row, side: "sell" as const }, { ...row, side: "buy" as const }])} rowId={(row) => `${row.coin}-${row.side}`} />,
    });
  }
  if (deviation.data && deviation.data.rows.length > 0) {
    const rows = deviation.data.rows;
    const over = rows.map((row) => ({ row, figures: row.windows["14d"] })).filter((one) => one.figures !== null);
    chapters.push({
      id: "deviation",
      subject: "Deviation from one dollar",
      title: glance.data?.hours14d ? `Over 14 days, ${countText(glance.data.hours14d.beyond20bp)} of the ${countText(glance.data.hours14d.counted)} hourly closes counted ${glance.data.hours14d.beyond20bp === 1 ? "was" : "were"} more than 0.2% from one dollar.` : "How far the closes sat from one dollar.",
      text: `${over.map(({ row, figures }) => `${row.symbol}: ${countText(figures?.counted)} of ${countText(figures?.slots)} hours count, ${countText(figures?.withoutTrade)} had no trade`).join(". ")}. A close counts from ${rows[0].countedFrom.trades} trades and ${sizeText(rows[0].countedFrom.usd)}.`,
      figure: (
        <div className="grid min-w-0 grid-cols-1 gap-7">
          <ChapterTable n={++n} caption="The closes of each pair, by window" note={`Hourly closes up to 90 days, daily closes over every day. ${sources.cite("deviation", "candles of the pairs", deviation)}`} columns={DEVIATION_COLUMNS} rows={rows.flatMap((row) => deviationRows(row, true))} rowId={(row) => row.id} />
          {rows.map((row) => {
            const facts = gapBands(row);
            if (!facts) return null;
            return (
              <ReportFigure
                key={row.symbol}
                label={`Figure ${++drawn}`}
                caption={`${row.symbol}: how far from one dollar the ${facts.step}s closed, ${RANGE_WORDS[row.series.range]}`}
                note={`${countText(facts.counted)} ${facts.step}ly closes counted, in bands of 2 bp.${facts.counted < FEW_CLOSES ? " Too few to read a shape." : ""} ${sources.cite("deviation", "candles of the pairs", deviation)}`}
              >
                <GapBandsChart facts={facts} symbol={row.symbol} height={170} />
              </ReportFigure>
            );
          })}
        </div>
      ),
    });
  }
  if (trading.data && trading.data.rows.length > 0) {
    const rows = trading.data.rows;
    chapters.push({
      id: "trading",
      subject: "Trading behind the price",
      title: `${rows.map((row) => `${row.symbol} traded ${usdText(row.volume14dUsd)}`).join(" and ")} over 14 days.`,
      text: rows.map((row) => `${row.symbol}: ${row.volume24hUsd === null ? "the last 24 hours are not read" : `${usdText(row.volume24hUsd)} over 24 hours${row.volumeShareOfRealSupply === null ? "" : `, ${shareText(row.volumeShareOfRealSupply)} of its real supply`}`}`).join(". ") + ".",
      figure: (
        <div className="grid min-w-0 grid-cols-1 gap-7">
          <ChapterTable n={++n} caption="The trading of each pair" note={sources.cite("trading", "candles and volumes of the pairs", trading)} columns={tradingColumns} rows={rows} rowId={(row) => row.symbol} />
          {deviation.data?.rows.map((row) => (
            <ReportFigure key={row.symbol} label={`Figure ${++drawn}`} caption={`${row.symbol} traded against USDC by day, ${RANGE_WORDS[row.series.range]}`} note={`The first and the last day hold only a part of the day. ${sources.cite("deviation", "candles of the pairs", deviation)}`}>
              <TradedDaysChart days={tradedDays(row)} symbol={row.symbol} height={170} />
            </ReportFigure>
          ))}
        </div>
      ),
    });
  }
  if (history && hours) {
    const { busiest, quietest } = hours;
    chapters.push({
      id: "hours",
      subject: "When USDT0 trades",
      title: `USDT0 trades most at ${hourText(busiest.hour)} UTC: a median of ${usdText(busiest.medianUsd)} in that hour, against ${usdText(quietest.medianUsd)} at ${hourText(quietest.hour)}.`,
      text: `The dollars traded against USDC in each hour, ${dayText(hours.from)} to ${dayText(hours.to)}, set side by side by hour of the UTC day. ${plural(hours.withoutTrade, "hour")} of ${countText(hours.slots)} had no trade and ${hours.withoutTrade === 1 ? "counts" : "count"} as $0. Volume is not depth: a busy hour does not say what an order costs.`,
      figure: <ChapterTable n={++n} caption="USDT0 traded against USDC, by hour of the UTC day" note={`The days differ a lot around each median. ${sources.cite("hours", "hourly candles of 90 days", history)}`} columns={hoursColumns(hours.usd)} rows={hours.hours} rowId={(row) => String(row.hour)} />,
    });
  }
  const figures: HeadFigure[] = [];
  if (pairs.length > 0) {
    const source = sources.cite("books", "order books", books);
    figures.push({
      id: "depth",
      caption: "Depth within 0.2% of one dollar, the smaller side of each book",
      note: `≥ is a floor. The documentation asks ${sizeText(pairs[0].within20bp.requiredUsd)} on each side. ${source}`,
      drawing: <BarRows rows={pairs.map((row) => { const side = smallerSide(row.within20bp); return { id: row.coin, label: `${row.symbol}, smaller side`, parts: [{ value: side.usd, ink: inkOf(row.symbol) }], value: depthText(side), more: REQUIREMENT[side.requirement] }; })} />,
    });
    const sold = soldFirst;
    if (sold.length > 0) {
      figures.push({
        id: "cost",
        caption: `Cost of selling ${sold[0].size}, in basis points of the mid`,
        note: `The average price of the order against the mid. ${source}`,
        drawing: <BarRows rows={sold.map(({ row, bp, size }) => ({ id: row.coin, label: `${row.symbol}, sell ${size}`, parts: [{ value: bp, ink: inkOf(row.symbol) }], value: `${costText(bp)} bp` }))} />,
      });
    }
  }
  if (windows.length > 0) {
    const { trades, usd } = windows[0].row.countedFrom;
    figures.push({
      id: "hours",
      caption: "Hours that count over 14 days, out of all the hours of the window",
      note: `An hour counts from ${trades} trades and ${sizeText(usd)} traded. ${sources.cite("deviation", "candles of the pairs", deviation)}`,
      drawing: <BarRows max={Math.max(...windows.map(({ w }) => w.slots))} rows={windows.map(({ row, w }) => ({ id: row.symbol, label: row.symbol, parts: [{ value: w.counted, ink: SYMBOL_INK[row.symbol] }], value: `${countText(w.counted)} of ${countText(w.slots)}`, more: w.slots > 0 ? shareText(w.counted / w.slots) : "" }))} />,
    });
  }
  return (
    <StableReport
      page={data.page}
      tab="Peg"
      chapters={chapters}
      sources={sources}
      deck="How close USDT0 and USDE trade to one dollar on Hyperliquid, how much stands behind the price, and how often it moved away."
      method={[
        "Every price is read in USDC: USDC itself has no peg here. A book is a snapshot of 20 levels a side at most, not a verdict.",
        "The requirements are those the documentation sets for a quote asset: $100K a side within 0.2% of one dollar, $1M within 1%. The rule looks at samples over several days, which one book does not measure.",
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
