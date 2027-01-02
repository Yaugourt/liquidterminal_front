"use client";

import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { ReportFigure } from "../../perpetuals/shared/report-parts";
import type { BuybackPace, BuybackWindow, HypeBuybacks } from "@/services/hype";
import type { FoldColumn } from "../shared/FoldTable";
import { countText, dayText, dayYearText, gapText, hypeText, plural, priceText, shareText, signedUsdText, stampText, usdText } from "../shared/format";
import { ChapterTable, HypeReport, hypeSources, PAIR_COLUMNS, type HypeChapter } from "../shared/report";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { FundBars, FundLegend } from "../shared/fund";
import type { HeadFigure } from "../shared/HeadFigures";
import { LinesChart } from "../shared/LinesChart";
import { buybackSlots, halvesText, hoursOfDay, hourText, lowestDay } from "./model";
import { EVERY_DAY_COLUMNS, everyDay } from "./columns";
import { SIZE_COLUMNS } from "./panels/ExecutionsPanel";
import { DAYS_NEEDED, dips, placeInRange, priceBins } from "./prices";
import { HoursChart } from "./panels/HoursChart";
import { ShareBars } from "./panels/ShareBars";

const WINDOW_NAME: Record<string, string> = { "24h": "24 hours", "7d": "7 days", "30d": "30 days", all: "All days read" };
const none = (text: string, reason: string) => text || <NoData reason={reason} />;

const DAY_COLUMNS: readonly FoldColumn<BuybackWindow>[] = [
  { id: "window", header: "Window", width: "minmax(0,1fr)", cell: (row) => WINDOW_NAME[row.key] },
  { id: "read", header: "Days read", width: "auto", numeric: true, cell: (row) => `${row.daysRead} of ${row.daysExpected}` },
  { id: "total", header: "Bought", width: "auto", numeric: true, cell: (row) => usdText(row.totalUsd) },
  { id: "mean", header: "Average a day", width: "auto", numeric: true, phone: true, cell: (row) => none(usdText(row.meanDayUsd), "No full day was read") },
  { id: "median", header: "Median day", width: "auto", numeric: true, cell: (row) => none(usdText(row.medianDayUsd), "No full day was read") },
  { id: "price", header: "Price paid", width: "auto", numeric: true, cell: (row) => none(priceText(row.averagePriceUsd), "Nothing bought") },
];
/** The days of the table of prices, the newest first: the Screen has them all. */
const PRICE_DAYS = 14;
const PRICE_COLUMNS = ["day", "paid", "low", "high", "place"];
const PACE_COLUMNS: readonly FoldColumn<BuybackPace["windows"][number]>[] = [
  { id: "window", header: "Window", width: "minmax(0,1fr)", cell: (row) => WINDOW_NAME[row.key] },
  { id: "mean", header: "Average an hour", width: "auto", numeric: true, phone: true, cell: (row) => none(usdText(row.meanHourUsd), "No closed hour was read") },
  { id: "busiest", header: "Busiest hour", width: "auto", numeric: true, cell: (row) => none(usdText(row.busiestHour?.usd), "No closed hour was read") },
  { id: "idle", header: "No purchase", width: "auto", numeric: true, cell: (row) => countText(row.hoursWithoutBuy) },
  { id: "closed", header: "Hours read", width: "auto", numeric: true, cell: (row) => countText(row.closedHours) },
  { id: "missing", header: "Not read", width: "auto", numeric: true, cell: (row) => countText(row.hoursNotRead) },
];

export function BuybacksReport({ data, onRetry }: { data: HypeBuybacks; onRetry: () => void }) {
  const sources = hypeSources();
  const chapters: HypeChapter[] = [];
  const n = () => chapters.length + 1;
  const { glance, days, shareOfVolume, pace, besideIncome, executions, prices } = data;

  if (glance.data) {
    const g = glance.data;
    chapters.push({
      id: "fund",
      subject: "What the fund holds",
      title: `The Assistance Fund holds ${hypeText(g.heldHype)} HYPE`,
      text: <>The fund&apos;s address holds {hypeText(g.heldHype)} HYPE, {shareText(g.shareOfMaxSupply)} of the maximum supply{g.valueUsd !== null && <>, worth {usdText(g.valueUsd)} at the price of the reading</>}. {g.averageEntry && <>Hyperliquid computes an average entry of {priceText(g.averageEntry.usd)}; we show it as given. </>}{sources.cite("glance", "Balance of the fund", glance)}</>,
      figure: (
        <ChapterTable n={n()} caption="The Assistance Fund" note="Average entry and cost: computed by Hyperliquid, not recomputed." columns={PAIR_COLUMNS} rowId={(row) => row.label}
          rows={[
            { label: "Held, HYPE", value: hypeText(g.heldHype) },
            { label: "Of max supply", value: none(shareText(g.shareOfMaxSupply), "Maximum supply not read") },
            { label: "Value at the price", value: none(usdText(g.valueUsd), "Price not read") },
            { label: "Cost", value: none(usdText(g.averageEntry?.costBasisUsd), "Hyperliquid gave no entry") },
            { label: "Average entry", value: none(priceText(g.averageEntry?.usd), "Hyperliquid gave no entry") },
            { label: "Value less cost", value: none(signedUsdText(g.unrealisedUsd), "Needs the price and the entry") },
          ]}
        />
      ),
    });
  }
  if (days.data && days.data.days.length > 0) {
    const d = days.data;
    const all = d.windows.find((window) => window.key === "all");
    const low = lowestDay(d);
    const high = all?.largestDay;
    if (all && low && high) {
      const missing = d.coverage.daysExpected - d.coverage.daysRead;
      chapters.push({
        id: "days",
        subject: "Purchases per day",
        title: `Between ${usdText(low.usd)} and ${usdText(high.usd)} of HYPE bought a day`,
        text: (
          <>
            From {dayYearText(d.coverage.from)} to {dayYearText(d.coverage.to)} the fund bought {usdText(all.totalUsd)} of HYPE over {plural(all.daysRead, "full day")}. The smallest day was {dayText(low.day)} with {usdText(low.usd)} and the largest {dayText(high.day)} with {usdText(high.usd)}. Half the days are under {usdText(all.medianDayUsd)}; the average is {usdText(all.meanDayUsd)}, and {usdText(all.meanDayWithoutLargestUsd)} without the largest day.
            {missing > 0 && <> {plural(missing, "day")} of the period {missing === 1 ? "was" : "were"} not read.</>} {sources.cite("days", "Purchases per day", days)}
          </>
        ),
        figure: <ChapterTable n={n()} caption="Purchases by window" note="Full UTC days only. A day that was not read is in no figure." columns={DAY_COLUMNS} rows={d.windows} rowId={(row) => row.key} />,
      });
    }
  }
  const volume = shareOfVolume.data;
  if (volume) {
    const { totals, highest, lowest, daysLeftOut } = volume;
    chapters.push({
      id: "volume",
      subject: "Share of the volume",
      title: `The fund bought ${shareText(totals.share)} of the HYPE traded on ${volume.pair}`,
      text: <>Over {plural(totals.days, "full day")} from {dayText(volume.from)} to {dayText(volume.to)}, it bought {hypeText(totals.boughtHype)} HYPE while {hypeText(totals.volumeHype)} changed hands on {volume.pair}. Half the days are under {shareText(volume.medianShare)}; they go from {shareText(lowest.share)} on {dayText(lowest.day)} to {shareText(highest.share)} on {dayText(highest.day)}. The volume is that of {volume.pair} spot only: perps and the other HYPE pairs are not in it.{daysLeftOut.length > 0 && <> {plural(daysLeftOut.length, "day")} {daysLeftOut.length === 1 ? "is" : "are"} left out: the purchases or the volume were not read.</>} {sources.cite("volume", "Purchases of the fund and HYPE/USDC volume", shareOfVolume)}</>,
      figure: (
        <ChapterTable n={n()} caption={`Purchases against the ${volume.pair} volume`} note="Both in HYPE. The volume is that of the daily candles of the pair." columns={PAIR_COLUMNS} rowId={(row) => row.label}
          rows={[
            { label: "Bought by the fund, HYPE", value: hypeText(totals.boughtHype) },
            { label: "Traded, HYPE", value: hypeText(totals.volumeHype) },
            { label: "Share", value: shareText(totals.share) },
            { label: "Median day", value: shareText(volume.medianShare) },
          ]}
        />
      ),
    });
  }
  if (days.data && prices.data && prices.data.days.length >= DAYS_NEEDED) {
    const p = prices.data;
    const hype = p.days.reduce((sum, row) => sum + row.boughtHype, 0);
    const usd = p.days.reduce((sum, row) => sum + row.boughtUsd, 0);
    const under = p.days.filter((row) => (placeInRange(row) ?? 1) < 0.5).length;
    const most = priceBins(p.days).reduce((top, bin) => (bin.hype > top.hype ? bin : top));
    const falling = dips(p);
    chapters.push({
      id: "prices",
      subject: "Prices paid",
      title: `The fund paid ${priceText(usd / hype)} on average, ${p.meanPlaceInRange === null ? "over the days read" : `at ${shareText(p.meanPlaceInRange)} of the range of the day`}`,
      text: <>Over {plural(p.days.length, "day")} from {dayText(p.days[0].day)} to {dayText(p.days[p.days.length - 1].day)}, 0% being the lowest price of {p.pair} that day and 100% the highest. It paid under the middle of the day on {countText(under)} of them. The largest part of the HYPE, {shareText(most.hype / hype)}, came on days with an average price of ${most.from} to ${most.to}.{falling && falling.fell.hype !== null && falling.rose.hype !== null && <> On the {plural(falling.fell.days, "day")} HYPE closed lower it bought {hypeText(falling.fell.hype)} HYPE on the median, against {hypeText(falling.rose.hype)} on the others.</>}{p.daysLeftOut.length > 0 && <> {plural(p.daysLeftOut.length, "day")} without the prices of the day {p.daysLeftOut.length === 1 ? "is" : "are"} left out.</>} {sources.cite("prices", "Purchases of the fund and daily prices of HYPE", prices)}</>,
      figure: <ChapterTable n={n()} caption={`Price paid and prices of the day, the last ${Math.min(PRICE_DAYS, days.data.days.length)} days`} note="Place: 0% is the lowest price of the day, 100% the highest." columns={EVERY_DAY_COLUMNS.filter((column) => PRICE_COLUMNS.includes(column.id)).map((column) => (column.id === "paid" ? { ...column, phone: true } : column))} rows={everyDay(days.data, p).slice(0, PRICE_DAYS)} rowId={(row) => row.day} />,
    });
  }
  if (pace.data && pace.data.windows.length > 0 && pace.data.windows[0].closedHours > 0) {
    const w = pace.data.windows[0];
    chapters.push({
      id: "pace",
      subject: "Pace",
      title: w.meanHourUsd === null ? "No closed hour was read" : `${usdText(w.meanHourUsd)} an hour over the last ${WINDOW_NAME[w.key]}`,
      text: <>Over {plural(w.closedHours, "closed hour")}, {w.hoursWithoutBuy === 0 ? "every hour had a purchase" : `${plural(w.hoursWithoutBuy, "hour")} had no purchase`}.{w.busiestHour && <> The busiest hour, {stampText(w.busiestHour.at)}, took {usdText(w.busiestHour.usd)}.</>} {sources.cite("pace", "Purchases per hour", pace)}</>,
      figure: <ChapterTable n={n()} caption="Purchases per hour, by window" note="The hour in progress is in no figure." columns={PACE_COLUMNS} rows={pace.data.windows} rowId={(row) => row.key} />,
    });
  }
  const clock = pace.data ? hoursOfDay(pace.data) : null;
  if (clock) {
    const ranked = [...clock.hours].sort((a, b) => (b.median ?? 0) - (a.median ?? 0));
    chapters.push({
      id: "hours",
      subject: "Hour of the day",
      title: `The fund buys most at ${hourText(clock.busiest.hour)} UTC, ${usdText(clock.busiest.median)} in a median hour`,
      text: <>Over the {plural(clock.dots.length, "closed hour")} read from {dayText(clock.from)} to {dayText(clock.to)}, half are under {usdText(clock.median)}. The quietest hour of the day is {hourText(clock.quietest.hour)}, with a median of {usdText(clock.quietest.median)}.{clock.halves && <> {halvesText(clock)}.</>} It describes the days read, not a schedule of the fund. {sources.cite("pace", "Purchases per hour", pace)}</>,
      figure: (
        <ChapterTable n={n()} caption="Median purchase by hour of the UTC day" note="The five highest and the lowest. Closed hours only." columns={PAIR_COLUMNS} rowId={(row) => row.label}
          rows={[...ranked.slice(0, 5), ranked[ranked.length - 1]].map((row) => ({ label: `${hourText(row.hour)}, ${plural(row.read, "day")} read`, value: usdText(row.median) }))}
        />
      ),
    });
  }
  if (besideIncome.data && besideIncome.data.days.length > 0) {
    const b = besideIncome.data;
    const t = b.totals;
    chapters.push({
      id: "income",
      subject: "Beside the income",
      title: `${usdText(t.boughtUsd)} bought, ${usdText(t.incomeUsd)} of protocol income`,
      text: <>Those are the totals of the {plural(t.days, "day")} from {dayText(b.days[0].day)} to {dayText(b.days[b.days.length - 1].day)} for which both were read.{t.reserveUsd > 0 && <> The income includes a reserve payment of {usdText(t.reserveUsd)}; without it, it is {usdText(t.incomeExcludingReserveUsd)}.</>} The two are put side by side; one is not the other. {sources.cite("income", "Purchases and income", besideIncome)}</>,
      figure: (
        <ChapterTable n={n()} caption={`Purchases and income, ${plural(t.days, "day")}`} note={b.daysLeftOut.length > 0 ? `${plural(b.daysLeftOut.length, "day")} left out: purchases or income not read.` : "In dollars."} columns={PAIR_COLUMNS} rowId={(row) => row.label}
          rows={[
            { label: "Bought", value: usdText(t.boughtUsd) },
            { label: "Income, measured", value: usdText(t.measuredUsd) },
            { label: "Income, estimated", value: usdText(t.estimatedUsd) },
            { label: "Income, total", value: usdText(t.incomeUsd) },
            ...(t.reserveUsd > 0 ? [{ label: "Of which reserve yield", value: usdText(t.reserveUsd) }, { label: "Income without it", value: usdText(t.incomeExcludingReserveUsd) }] : []),
          ]}
        />
      ),
    });
  }
  const w = executions.data?.windows.find((window) => window.key === "7d");
  // Without one day read there is nothing to tell of the week: its counts would be zeros nobody counted.
  if (w && w.daysRead > 0) {
    chapters.push({
      id: "executions",
      subject: "Executions",
      title: `Half the executions are under ${hypeText(w.medianSizeHype)} HYPE`,
      text: <>From {dayText(w.from)} to {dayText(w.to)} the fund&apos;s purchases were filled in {countText(w.fills)} executions.{w.largest && <> The largest was {hypeText(w.largest.hype)} HYPE, {usdText(w.largest.usd)}.</>}{w.medianGapMs !== null && <> The median gap between two is {gapText(w.medianGapMs)}</>}{w.longestPauseMs !== null && <> and the longest pause {gapText(w.longestPauseMs)}</>}. {sources.cite("executions", "Executions of the fund", executions)}</>,
      figure: <ChapterTable n={n()} caption={`Executions by size, ${dayText(w.from)} to ${dayText(w.to)}`} note={`${w.daysRead} of ${w.daysExpected} days read.`} columns={SIZE_COLUMNS} rows={w.sizeClasses} rowId={(row) => row.key} />,
    });
  }
  const figures: HeadFigure[] = [];
  const slots = days.data ? buybackSlots(days.data, null).slice(-30) : [];
  if (slots.some((slot) => slot.read !== null)) {
    const source = sources.cite("days", "Purchases per day", days);
    const span = `${dayText(slots[0].day)} to ${dayText(slots[slots.length - 1].day)}`;
    figures.push({
      id: "days",
      caption: `Bought by the Assistance Fund, by UTC day, ${span}`,
      note: `Full days, in dollars. A bar cut at the top stands far above the others: its amount is written. ${source}`,
      drawing: (
        <>
          <FundBars slots={slots} measure="usd" label={`Bought by the Assistance Fund per UTC day, ${span}`} height={160} />
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary"><FundLegend slots={slots} /></div>
        </>
      ),
    });
    const paid = slots.map((slot) => (slot.read && slot.read.hype > 0 ? slot.read.usd / slot.read.hype : null));
    if (paid.filter((value) => value !== null).length > 1) {
      figures.push({
        id: "paid",
        caption: "Average price paid, on the same days",
        note: `Dollars spent over HYPE bought. The scale does not start at zero. ${source}`,
        drawing: (
          <LinesChart
            days={slots.map((slot) => slot.day)}
            series={[{ id: "price", ink: "violet", values: paid }]}
            label="Average price the fund paid per UTC day"
            axisText={(v) => `$${v}`}
            height={120}
            tip={(i) => (
              <>
                <TipTitle>{dayYearText(slots[i].day)}</TipTitle>
                <TipLine><TipFigure label="Average price" value={priceText(paid[i]) || "not read"} /></TipLine>
              </>
            )}
          />
        ),
      });
    }
  }
  if (volume) {
    figures.push({
      id: "volume",
      caption: `Share of the ${volume.pair} volume bought by the fund, by UTC day`,
      note: `HYPE bought over HYPE traded on ${volume.pair} spot only.${volume.daysLeftOut.length > 0 ? " Hatched: not known." : ""} ${sources.cite("volume", "Purchases of the fund and HYPE/USDC volume", shareOfVolume)}`,
      drawing: <ShareBars data={volume} height={130} />,
    });
  }
  const hours = chapters.find((chapter) => chapter.id === "hours");
  if (clock && hours) {
    const held = clock.top.held > 0 ? ` Open dots: ${plural(clock.top.held, "hour")} above ${usdText(clock.top.cap)}, held on the top edge.` : "";
    hours.figure = (
      <div className="grid gap-7">
        <ReportFigure label={`Figure ${figures.length + 1}`} caption={`Bought in each hour, by hour of the UTC day, ${dayText(clock.from)} to ${dayText(clock.to)}`} note={`One dot per closed hour, in dollars. The mark on each column is its median.${held}`}>
          <HoursChart view={clock} height={260} />
        </ReportFigure>
        {hours.figure}
      </div>
    );
  }
  return (
    <HypeReport figures={figures} page={data.page} tab="Buybacks" chapters={chapters} sources={sources} onRetry={onRetry} deck="What the Assistance Fund holds and buys, from the same readings as the Screen."
      method={[
        "A day is a UTC day. The day in progress is in no average.",
        "The price paid is the dollars spent divided by the HYPE bought. The average entry is Hyperliquid's own figure.",
        "A day or an hour that was not read is named as such and is in no total. It never counts as zero.",
      ]}
    />
  );
}
