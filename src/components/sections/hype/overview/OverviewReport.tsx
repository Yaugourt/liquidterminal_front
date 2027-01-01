"use client";

import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { LinesChart } from "../shared/LinesChart";
import { MONTH_COLUMNS, FALL_COLUMNS } from "./columns";
import { btcFalls, COINS, incomeWindow, PART, priceRange } from "./model";
import { FallsChart } from "./panels/FallsChart";
import { COIN_INK } from "./panels/PricePanel";
import { PART_COLUMNS } from "./panels/SupplyPartsPanel";
import { correlation, CORRELATION_DAYS, drawdown, priceMonths, VOLATILITY_DAYS, volatility, wholeMonths } from "./trends";
import { INCOME_ORIGINS, type HypeOverview } from "@/services/hype";
import { changeText, countText, dayText, dayYearText, hypeText, plural, priceText, shareText, usdText } from "../shared/format";
import { originsLacking } from "../shared/income";
import { ORIGIN_INK, ORIGIN_LABEL, originNames } from "../shared/labels";
import { Key, Swatch } from "../shared/ink";
import { RowName, type FoldColumn } from "../shared/FoldTable";
import { ChapterTable, HypeReport, hypeSources, PAIR_COLUMNS, type HypeChapter, type PairRow } from "../shared/report";
import { nextPaymentText } from "../shared/reserve";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { ReportFigure } from "../../perpetuals/shared/report-parts";

/** The months of the table, the newest first: the Screen has them all. */
const MONTHS = 13;
const MONTH_REPORT = ["month", "close", "change", "btc", "volume"];
const pairs = (n: number, caption: string, note: React.ReactNode, rows: readonly PairRow[]) => <ChapterTable n={n} caption={caption} note={note} columns={PAIR_COLUMNS} rows={rows} rowId={(row) => row.label} />;

/** The Report of the Overview: the figures of the Screen, one chapter a block, each beside its table. */
export function OverviewReport({ data, onRetry }: { data: HypeOverview; onRetry: () => void }) {
  const sources = hypeSources();
  const chapters: HypeChapter[] = [];
  const { glance, price, supplyParts, income, fund, staking, holders, reserveYield } = data;
  const n = () => chapters.length + 1;

  if (glance.data) {
    const g = glance.data;
    const ref = sources.cite("glance", "Price, supply and spot volume", glance);
    const closes = price.data;
    const range = closes ? priceRange(closes, "90d") : null;
    const rows: PairRow[] = [
      { label: "Price", value: priceText(g.priceUsd) },
      { label: "Change, 24 h", value: changeText(g.change24h) || <NoData reason="No price 24 hours ago" /> },
      { label: "Market cap", value: usdText(g.marketCapUsd) },
      { label: "Fully diluted value", value: usdText(g.fullyDilutedUsd) || <NoData reason="Maximum supply not read" /> },
      { label: "Spot volume, 24 h", value: usdText(g.spotVolume24h.totalUsd) },
      ...(closes ? [{ label: `Highest close, ${dayYearText(closes.highestClose.day)}`, value: priceText(closes.highestClose.usd) }] : []),
      ...(range ? COINS.map((coin) => ({ label: `${coin.label}, 90 days to ${dayText(range.days[range.days.length - 1])}`, value: changeText(range.change[coin.id]) || <NoData reason="No close on the first or last day" /> })) : []),
    ];
    chapters.push({
      id: "price",
      subject: "Price",
      title: `HYPE trades at ${priceText(g.priceUsd)}, a market cap of ${usdText(g.marketCapUsd)}`,
      text: (
        <>
          At the time of the reading HYPE traded at {priceText(g.priceUsd)} on its USDC spot pair. Times the {hypeText(g.circulatingHype)} HYPE Hyperliquid counts as circulating, that is a market cap of {usdText(g.marketCapUsd)}.{" "}
          {closes && <>The last full day, {dayText(closes.lastFullDay)}, closed at {priceText(closes.lastCloseUsd)}, {shareText(-closes.fromHighestClose)} under the highest daily close. </>}
          {ref} {closes && sources.cite("price", "Daily closes", price)}
        </>
      ),
      figure: pairs(n(), "Price and market", "HYPE/USDC spot. Changes over 90 days are between daily closes.", rows),
    });
  }
  const falls = price.data ? btcFalls(price.data, "52w") : null;
  const span = falls ? `${dayYearText(falls.pairs[0].day)} to ${dayYearText(falls.pairs[falls.pairs.length - 1].day)}` : "";
  if (falls) {
    const { days, more, rose, btc, hype } = falls.falls;
    chapters.push({
      id: "falls",
      subject: "When BTC falls",
      title: `HYPE fell more than BTC on ${shareText(more / days)} of the days BTC fell`,
      text: <>From {span}, BTC closed lower than the day before on {plural(days, "day")}. HYPE lost more on {countText(more)} of them and rose on {countText(rose)}. On the median of those days BTC changed by {changeText(btc)} and HYPE by {changeText(hype)}.{falls.big.days > 0 && <> When BTC lost 3% or more, on {plural(falls.big.days, "day")}, HYPE lost more on {countText(falls.big.more)}.</>} These are past days, not a forecast. {sources.cite("price", "Daily closes", price)}</>,
      figure: pairs(n(), "HYPE on the days BTC fell", `Close to close, UTC days, ${span}.`, [
        { label: "Days BTC fell", value: countText(days) },
        { label: "HYPE fell more", value: countText(more) },
        { label: "HYPE rose", value: countText(rose) },
        { label: "BTC, median of those days", value: changeText(btc) },
        { label: "HYPE, median of those days", value: changeText(hype) },
        ...(falls.big.days > 0 ? [{ label: "BTC down 3% or more, HYPE fell more", value: `${countText(falls.big.more)} of ${countText(falls.big.days)}` }] : []),
      ]),
    });
  }
  const months = price.data ? priceMonths(price.data) : [];
  const whole = wholeMonths(months);
  if (price.data && whole.length > 0) {
    const linked = correlation(price.data);
    const spread = volatility(price.data);
    const up = whole.filter((row) => row.change > 0).length;
    chapters.push({
      id: "months",
      subject: "Month by month",
      title: `HYPE gained in ${up} of ${plural(whole.length, "whole month")}`,
      text: <>A month goes from the last close of the one before to its own last close. A month that is not whole is in the table and not in the count.{spread && <> Over the last {VOLATILITY_DAYS} days HYPE was {(spread.now.hype / spread.now.btc).toFixed(2)} times as volatile as BTC: {shareText(spread.now.hype)} a year against {shareText(spread.now.btc)}.</>}{linked && <> Their daily changes had a correlation of {linked.now.toFixed(2)} over {CORRELATION_DAYS} days, where 1 is moving together every day and 0 is no link.</>} {sources.cite("price", "Daily closes", price)}</>,
      figure: <ChapterTable n={n()} caption={`HYPE by calendar month, the last ${Math.min(MONTHS, months.length)}`} note="Traded: on HYPE/USDC spot only." columns={MONTH_COLUMNS.filter((column) => MONTH_REPORT.includes(column.id))} rows={[...months].reverse().slice(0, MONTHS)} rowId={(row) => row.month} />,
    });
  }
  const under = price.data ? drawdown(price.data) : null;
  if (under && under.falls.length > 0) {
    chapters.push({
      id: "past-falls",
      subject: "Past falls",
      title: under.now === 0 ? "HYPE is at its highest close" : `HYPE is ${shareText(-under.now)} under its highest close`,
      text: <>HYPE fell by 20% or more from a highest close {plural(under.falls.length, "time")}. The deepest point was {changeText(under.deepest.depth)}, on {dayYearText(under.deepest.day)}. It closed within 5% of its peak on {shareText(under.near.days / under.near.of)} of the {plural(under.near.of, "day")} known. {sources.cite("price", "Daily closes", price)}</>,
      figure: <ChapterTable n={n()} caption="Falls of 20% and more" note="Close to close. Days: from the peak until HYPE closes there again, or until now." columns={FALL_COLUMNS} rows={[...under.falls].reverse()} rowId={(row) => row.peakDay} twoLines />,
    });
  }
  if (supplyParts.data) {
    const s = supplyParts.data;
    const part = (key: string) => s.parts.find((row) => row.key === key);
    const circ = part("circulating");
    const reserve = part("emissionsReserve");
    chapters.push({
      id: "supply",
      subject: "Supply",
      title: `${shareText(circ?.shareOfMax)} of the maximum supply circulates`,
      text: <>Of a maximum of {hypeText(s.maxSupplyHype)} HYPE, {hypeText(circ?.hype)} circulates by Hyperliquid&apos;s own count and {hypeText(reserve?.hype)} sits in the emissions reserve. The Assistance Fund holds {hypeText(part("heldByAssistanceFund")?.hype)}, which is outside the circulating figure. {sources.cite("supply", "Parts of the supply", supplyParts)}</>,
      figure: <ChapterTable n={n()} caption="Parts of the maximum supply" note="The parts add up to the maximum." columns={PART_COLUMNS} rows={s.parts} rowId={(row) => row.key} />,
    });
  }
  if (income.data) {
    const i = income.data;
    const week = incomeWindow(i, "7d");
    const month = incomeWindow(i, "30d");
    if (month) {
      const lacks = originsLacking(month, i.origins);
      const origins = INCOME_ORIGINS.map((origin) => ({ origin, week: week?.byOrigin[origin] ?? null, month: month.byOrigin[origin] }));
      const columns: readonly FoldColumn<(typeof origins)[number]>[] = [
        { id: "origin", header: "Origin", width: "minmax(0,1fr)", cell: (row) => <RowName mark={<Swatch ink={ORIGIN_INK[row.origin].ink} fill={ORIGIN_INK[row.origin].estimated ? "estimated" : "plain"} />}>{ORIGIN_LABEL[row.origin]}</RowName> },
        { id: "week", header: "7 days", width: "auto", numeric: true, cell: (row) => (row.week === null ? <NoData reason="Not read" /> : usdText(row.week)) },
        { id: "month", header: "30 days", width: "auto", numeric: true, phone: true, cell: (row) => (row.month === null ? <NoData reason="Not read" /> : usdText(row.month)) },
      ];
      chapters.push({
        id: "income",
        subject: "Protocol income",
        title: `The protocol took in ${usdText(month.totalUsd)} in 30 days${lacks.length > 0 ? `, ${plural(lacks.length, "origin")} not read` : ""}`,
        text: (
          <>
            Over the 30 days to {dayText(i.lastDay)} the protocol income was {usdText(month.totalUsd)}, of which {usdText(month.measuredUsd)} measured and {usdText(month.estimatedUsd)} estimated.{lacks.length > 0 && <> That total is not complete, it lacks what was not read: {originNames(lacks)}.</>}
            {month.reserveUsd > 0 && <> Without the reserve payment of {usdText(month.reserveUsd)} it was {usdText(month.totalExcludingReserveUsd)}{month.perDayExcludingReserveUsd !== null && <>, or {usdText(month.perDayExcludingReserveUsd)} a day</>}.</>} This is what the protocol takes in, not what holders receive. {sources.cite("income", "Income by origin", income)}
          </>
        ),
        figure: <ChapterTable n={n()} caption={`Income by origin, to ${dayText(i.lastDay)}`} note="Hatched: estimated." columns={columns} rows={origins} rowId={(row) => row.origin} />,
      });
    }
  }
  if (fund.data) {
    const f = fund.data;
    const b = f.buybacks;
    chapters.push({
      id: "fund",
      subject: "Assistance Fund",
      title: `The Assistance Fund holds ${hypeText(f.heldHype)} HYPE`,
      text: (
        <>
          That is {shareText(f.shareOfMaxSupply)} of the maximum supply{f.valueUsd !== null && <>, worth {usdText(f.valueUsd)} at the price of the reading</>}.
          {b && b.meanDayUsd !== null && <> Over the {plural(b.daysRead, "full day")} read between {dayText(b.from)} and {dayText(b.to)} it bought {usdText(b.meanDayUsd)} of HYPE a day on average.</>}
          {b && b.missingDays.length > 0 && <> {plural(b.missingDays.length, "day")} of that window {b.missingDays.length === 1 ? "was" : "were"} not read and {b.missingDays.length === 1 ? "is" : "are"} in no average.</>} {sources.cite("fund", "Balance and purchases of the fund", fund)}
        </>
      ),
      figure: pairs(n(), "The Assistance Fund", "Average entry: computed by Hyperliquid, not recomputed.", [
        { label: "Held, HYPE", value: hypeText(f.heldHype) },
        { label: "Of max supply", value: shareText(f.shareOfMaxSupply) || <NoData reason="Maximum supply not read" /> },
        { label: "Value at the price", value: usdText(f.valueUsd) || <NoData reason="Price not read" /> },
        ...(f.averageEntry ? [{ label: "Average entry", value: priceText(f.averageEntry.usd) }] : []),
        ...(b ? [{ label: "Bought per day", value: usdText(b.meanDayUsd) || <NoData reason="No full day was read" /> }, { label: "Days read", value: `${b.daysRead} of ${b.daysExpected}` }] : []),
      ]),
    });
  }
  if (staking.data || holders.data) {
    const s = staking.data;
    const h = holders.data;
    chapters.push({
      id: "staking",
      subject: s && h ? "Staking and holders" : s ? "Staking" : "Holders",
      title: s ? `${shareText(s.shareOfTotalSupply)} of the total supply is staked` : `${countText(h?.holders)} addresses hold HYPE`,
      text: (
        <>
          {s && <>{hypeText(s.stakedHype)} HYPE is staked with {s.validators.active} active validators; the five largest hold {shareText(s.top5ShareOfActiveStake)} of the active stake. {sources.cite("staking", "Validators", staking)} </>}
          {h && <>{countText(h.holders)} addresses hold HYPE, spot plus staked. An address is not a person. {sources.cite("holders", "Holders", holders)}</>}
        </>
      ),
      figure: pairs(n(), "Staking and holders", "Staked share: of the total supply. Reward: an estimate of Hyperliquid, before the commission.", [
        ...(s ? [
          { label: "Staked, HYPE", value: hypeText(s.stakedHype) },
          { label: "Of total supply", value: shareText(s.shareOfTotalSupply) },
          { label: "Active validators", value: `${s.validators.active} of ${s.validators.total}` },
          { label: "Top 5, of active stake", value: shareText(s.top5ShareOfActiveStake) },
          { label: "Reward a year, estimate", value: shareText(s.rewardYearEstimate) || <NoData reason="Hyperliquid gives no rate" /> },
        ] : []),
        ...(h ? [{ label: "Addresses with HYPE", value: countText(h.holders) }] : []),
      ]),
    });
  }
  if (reserveYield.data) {
    const r = reserveYield.data;
    const last = r.payments.at(-1);
    chapters.push({
      id: "reserve",
      subject: "Reserve yield",
      title: last ? `The last reserve payment was ${usdText(last.usd)}, on ${dayYearText(last.day)}` : "No reserve payment was found",
      text: <>The yield on USDC reserves has been paid to the protocol {r.payments.length} times, {usdText(r.paidInAllUsd)} in all, and {r.sentNextDay.count} of {r.sentNextDay.of} payments went to the Assistance Fund the next day. The next one is {nextPaymentText(r, reserveYield.readTo)}: the date is inferred from the past payments. {sources.cite("reserve", "Reserve yield", reserveYield)}</>,
      figure: pairs(n(), "Payments of the reserve yield", "In dollars, on the day of the payment, UTC.", r.payments.map((p) => ({ label: dayYearText(p.day), value: usdText(p.usd) }))),
    });
  }
  const figures: HeadFigure[] = [];
  if (supplyParts.data) {
    const s = supplyParts.data;
    const drawn = s.parts.filter((part) => part.shareOfMax >= 0.005);
    const small = s.parts.filter((part) => part.shareOfMax < 0.005 && part.hype > 0);
    figures.push({
      id: "parts",
      caption: "Where the maximum supply sits",
      note: `Shares of ${hypeText(s.maxSupplyHype)} HYPE.${small.length > 0 ? ` Too small to draw: ${small.map((part) => `${PART[part.key].label.toLowerCase()}, ${hypeText(part.hype)}`).join("; ")}.` : ""} ${sources.cite("supply", "Parts of the supply", supplyParts)}`,
      drawing: <BarRows heads={{ label: "Part", value: "HYPE", more: "Share" }} rows={drawn.map((part) => ({ id: part.key, label: PART[part.key].label, parts: [{ value: part.hype, ink: PART[part.key].ink }], value: hypeText(part.hype), more: shareText(part.shareOfMax) }))} />,
    });
  }
  const view = price.data ? priceRange(price.data, "90d") : null;
  if (view && view.closes.hype.filter((value) => value !== null).length > 1) {
    figures.push({
      id: "price",
      caption: `The price of HYPE, daily close, 90 days to ${dayText(view.days[view.days.length - 1])}`,
      note: `HYPE/USDC spot. The scale does not start at zero. ${sources.cite("price", "Daily closes", price)}`,
      drawing: (
        <LinesChart
          days={view.days}
          series={[{ id: "hype", ink: "white", values: view.closes.hype }]}
          label="Daily close of HYPE in dollars, 90 days"
          axisText={(v) => `$${v}`}
          height={150}
          tip={(i) => (
            <>
              <TipTitle>{dayYearText(view.days[i])}</TipTitle>
              <TipLine><TipFigure label="Close" value={priceText(view.closes.hype[i]) || "not read"} /></TipLine>
            </>
          )}
        />
      ),
    });
  }
  const chapter = chapters.find((one) => one.id === "falls");
  if (falls && chapter) {
    const held = falls.scale.held > 0 ? ` Open dots: ${plural(falls.scale.held, "day")} past the scale, held on the edge.` : "";
    chapter.figure = (
      <div className="grid gap-7">
        <ReportFigure label={`Figure ${figures.length + 1}`} caption={`Daily change of HYPE against BTC, ${span}`} note={`One dot per UTC day, close to close.${held} Past days, not a forecast.`}>
          <FallsChart view={falls} height={300} />
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
            <Key ink={COIN_INK.hype}>BTC fell, HYPE fell more</Key>
            <Key ink={COIN_INK.btc}>BTC fell, HYPE did not fall more</Key>
            <Key ink="dim">BTC did not fall</Key>
          </div>
        </ReportFigure>
        {chapter.figure}
      </div>
    );
  }
  return (
    <HypeReport figures={figures} page={data.page} tab="Overview" chapters={chapters} sources={sources} onRetry={onRetry} deck="Price, supply, income and buybacks of HYPE, from the same readings as the Screen."
      method={[
        "Shares of the supply are shares of the maximum supply, except the staked share, which is of the total supply.",
        "Estimated income is worked out: spot fees double the share the protocol keeps, and amounts paid in HYPE for HIP-3 auctions and priority fees are valued at the close of their UTC day.",
        "A day that was not read is left out of every average and named as such. It never counts as zero.",
      ]}
    />
  );
}
