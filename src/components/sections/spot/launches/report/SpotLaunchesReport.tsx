"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Block, SpotLaunches, SpotSale, SpotSlot, SpotUnpairedRow } from "@/services/spot";
import { track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { auctionPrice } from "../../shared/auction";
import { dayText, hypeAmount, shareText } from "../../shared/labels";
import { oldestRead } from "../../shared/read-times";
import { noted, ReportMethod, sourceText } from "../../shared/report-parts";
import { FitTable, LinesTable, type Line } from "../../shared/report-tables";
import { TokenLink } from "../../shared/TokenLink";
import { pairCell, refToken, SaleToken, supplyCell, volumeValue } from "../cells";
import { agoText, CAUSE_TEXT, endedSlots, holdsRule, minuteText, monthText, OUTCOMES, offRuleSales, stampText, WINDOW_LABEL } from "../model";
import { bandMedian, bandRows, bandShare, type BandRow } from "../panels/BandsPanel";
import { PaidChart } from "../panels/PaidChart";
import { priceRows, tradedShare, tradedText, type PriceRow } from "../panels/PriceOutcomePanel";
import { refusedDays } from "../panels/RefusedPanel";
import { buildSpotLaunchesReport, figureSales, reportSales, type LaunchChapter } from "./model";

/**
 * The blocks that date the sheet. The deploy actions are not one of them: they are a copy refreshed by other readers, so
 * their chapter says its own days and its source its own time.
 */
const DATING = ["auction", "slots", "paid", "months", "bands", "outcomes", "unpaired", "sales"] as const;
const DAY_MS = 86_400_000;

const SLOT_COLUMNS: ReadonlyArray<FitColumn<SpotSlot & { open: boolean }>> = [
  { id: "slot", header: "Slot start, UTC", width: track(96, true), need: 96, fold: 0, cell: (row) => stampText(row.startAt).replace(" UTC", "") },
  { id: "start", header: "Start", width: track(56), need: 56, fold: 1, numeric: true, cell: (row) => (row.startHype === null ? <NoData reason="The sale does not fit the rule: no start price is computed" /> : hypeAmount(row.startHype)) },
  { id: "sale", header: "Sale", width: track(84, true), need: 84, fold: 0, cell: (row) => (row.sale ? refToken(row.sale) : row.open ? "Open" : "No sale") },
  { id: "paid", header: "Paid", width: track(56), need: 56, fold: 0, numeric: true, cell: (row) => (row.sale ? hypeAmount(row.sale.paidHype) : <NoData reason="No sale in this slot" />) },
];

interface MonthRow {
  id: string;
  month: string;
  ended: number;
  atFloor: number;
  aboveFloor: number;
  noSale: number;
}

const MONTH_COLUMNS: ReadonlyArray<FitColumn<MonthRow>> = [
  { id: "month", header: "Month", width: track(72, true), need: 72, fold: 0, cell: (row) => row.month },
  { id: "ended", header: "Slots", width: track(44), need: 44, fold: 0, numeric: true, cell: (row) => formatCount(row.ended) },
  { id: "floor", header: "Floor", width: track(44), need: 44, fold: 1, numeric: true, cell: (row) => formatCount(row.atFloor) },
  { id: "above", header: "Above", width: track(44), need: 44, fold: 2, numeric: true, cell: (row) => formatCount(row.aboveFloor) },
  { id: "none", header: "No sale", width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => formatCount(row.noSale) },
];

const BAND_COLUMNS: ReadonlyArray<FitColumn<BandRow>> = [
  { id: "band", header: "Band", width: track(132, true), need: 132, fold: 0, cell: (row) => row.name },
  { id: "sales", header: "Sales", width: track(44), need: 44, fold: 0, numeric: true, cell: (row) => formatCount(row.band.sales) },
  { id: "share", header: "Share", width: track(52), need: 52, fold: 1, numeric: true, cell: bandShare },
  { id: "median", header: "Median", width: track(56), need: 56, fold: 2, numeric: true, cell: bandMedian },
];

const PRICE_COLUMNS = (unit: string): ReadonlyArray<FitColumn<PriceRow>> => [
  { id: "band", header: `Paid, ${unit}`, width: track(132, true), need: 132, fold: 0, cell: (row) => row.name },
  { id: "traded", header: "Traded in 24h", width: track(104), need: 104, fold: 0, numeric: true, cell: tradedText },
  { id: "share", header: "Share", width: track(52), need: 52, fold: 1, numeric: true, cell: tradedShare },
];

interface OutcomeLine {
  id: string;
  period: string;
  tokens: number;
  trading: number;
  noTrade: number;
  noPair: number;
}

const OUTCOME_COLUMNS: ReadonlyArray<FitColumn<OutcomeLine>> = [
  { id: "period", header: "Sold in", width: track(76, true), need: 76, fold: 0, cell: (row) => row.period },
  { id: "tokens", header: "Tokens", width: track(48), need: 48, fold: 1, numeric: true, cell: (row) => formatCount(row.tokens) },
  { id: "trading", header: OUTCOMES[0].label, width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => formatCount(row.trading) },
  { id: "noTrade", header: "No trade", width: track(56), need: 56, fold: 0, numeric: true, cell: (row) => formatCount(row.noTrade) },
  { id: "noPair", header: OUTCOMES[2].label, width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => formatCount(row.noPair) },
];

const UNPAIRED_COLUMNS = (): ReadonlyArray<FitColumn<SpotUnpairedRow>> => [
  { id: "token", header: "Token", width: track(92, true), need: 92, fold: 0, cell: (row) => <TokenLink token={row.token} className="truncate font-medium" /> },
  { id: "sold", header: "Sold", width: track(84), need: 84, fold: 0, numeric: true, cell: (row) => dayText(row.soldAt) },
  { id: "pair", header: "Pair", width: track(84, true), need: 84, fold: 0, cell: pairCell },
  { id: "supply", header: "Max supply", width: track(76), need: 76, fold: 1, numeric: true, cell: supplyCell },
];

interface CauseLine {
  id: string;
  cause: string;
  attempts: number;
  share: number | null;
}

const CAUSE_COLUMNS: ReadonlyArray<FitColumn<CauseLine>> = [
  { id: "cause", header: "Cause", width: track(180, true), need: 180, fold: 0, cell: (row) => <span className="truncate">{row.cause}</span> },
  { id: "attempts", header: "Attempts", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => formatCount(row.attempts) },
  { id: "share", header: "Share", width: track(52), need: 52, fold: 1, numeric: true, cell: (row) => (row.share === null ? <NoData reason="A sold slot is not a refusal" /> : shareText(row.share)) },
];

const SALE_COLUMNS: ReadonlyArray<FitColumn<SpotSale>> = [
  { id: "time", header: "Sold, UTC", width: track(92), need: 92, fold: 0, cell: (row) => stampText(row.at).replace(" UTC", "") },
  { id: "token", header: "Token", width: track(96, true), need: 96, fold: 0, cell: (row) => <SaleToken token={row.token} reason={row.tokenReason} /> },
  { id: "paid", header: "Paid, HYPE", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => hypeAmount(row.paid) },
  { id: "volume", header: "Volume, 24h", width: track(80), need: 80, fold: 1, numeric: true, cell: volumeValue },
];

const OFF_COLUMNS: ReadonlyArray<FitColumn<SpotSale>> = [
  { id: "token", header: "Token", width: track(92, true), need: 92, fold: 0, cell: (row) => <SaleToken token={row.token} reason={row.tokenReason} /> },
  { id: "time", header: "Sold", width: track(84), need: 84, fold: 1, numeric: true, cell: (row) => dayText(row.at) },
  { id: "paid", header: "Paid", width: track(60), need: 60, fold: 0, numeric: true, cell: (row) => hypeAmount(row.paid) },
  { id: "rule", header: "Rule", width: track(60), need: 60, fold: 0, numeric: true, cell: (row) => (row.slot ? hypeAmount(row.slot.ruleHype) : <NoData reason="The slots are not computed" />) },
];

function auctionLines(data: SpotLaunches): Line[] {
  const a = data.auction.data;
  if (!a) return [];
  const price = auctionPrice(a);
  const rule = holdsRule(a);
  const newest = a.newest;
  const readAt = data.auction.readAt;
  const notRead = (reason: string) => <NoData reason={reason} />;
  return [
    { id: "price", label: price.state === "sold" ? "Sold for" : "Price at the read", value: price.value === null ? notRead("The price of the slot is not read") : hypeAmount(price.value) },
    { id: "opened", label: "Slot started", value: stampText(a.startAt) },
    { id: "start", label: "Start price", value: hypeAmount(a.startHype) },
    { id: "floor", label: "Floor", value: hypeAmount(a.floorHype) },
    { id: "ends", label: "Slot ends", value: stampText(a.endAt) },
    { id: "slot", label: "This slot", value: a.soldHype === null ? "Open, no sale" : a.slotSale ? <span>Sold, {refToken(a.slotSale)}</span> : "Sold" },
    ...(rule ? [{ id: "next", label: "Next start, expected", value: hypeAmount(a.next.startHype) }] : []),
    ...(newest
      ? [
          { id: "newest", label: "Newest token", value: <TokenLink token={newest.token} /> },
          { id: "deployed", label: "Its sale", value: newest.deployedAt === null ? notRead("The details of this token are not read") : stampText(newest.deployedAt) },
        ]
      : []),
    ...(a.soldHype === null && a.lastSale && readAt !== null ? [{ id: "dry", label: "No sale for", value: agoText(readAt, a.lastSale.at) }] : []),
  ];
}

/**
 * The Report of the Launches tab: the same page written on paper, from the answer the screen already holds (no second
 * read). The title is the strongest finding, Figure 1 the price of every sale in HYPE, then one chapter per subject with
 * its table, the method and the numbered sources with their read times. A block not read leaves its chapter unwritten.
 */
export function SpotLaunchesReport({ data, onRetry }: { data: SpotLaunches; onRetry: () => void }) {
  const model = useMemo(() => buildSpotLaunchesReport(data), [data]);
  const readAt = oldestRead(data, DATING);
  if (model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report yet" />;

  const sources = createSourceList();
  const cite = (block: Block<unknown>, what: string) => {
    const text = sourceText(what, block);
    return sources.cite(text, text);
  };
  const counters = { table: 0 };
  const label = () => `Table ${++counters.table}`;
  const salesSource = "the past sales of the deploy auction";
  const rows = data.sales.data?.rows ?? null;
  const hypeSales = rows ? figureSales(rows, data.asOf) : [];
  const floor = data.paid.data?.floorHype ?? data.auction.data?.floorHype ?? null;

  const figureOne =
    hypeSales.length > 0 && floor !== null ? (
      <ReportFigure label="Figure 1" caption={`The price paid by each sale since ${dayText(hypeSales[hypeSales.length - 1].at)}, in HYPE`} note={noted("A dot per sale, a ring for a sale off the rule of the slots. Sales paid in USDC are not drawn.", data.sales, [cite(data.sales, salesSource)])}>
        <PaidChart
          sales={hypeSales}
          from={hypeSales[hypeSales.length - 1].at - 3 * DAY_MS}
          to={data.asOf}
          floor={floor}
          label={`The price paid by ${formatCount(hypeSales.length)} sales of the deploy auction in HYPE`}
          tip={(sale) => `${minuteText(sale.at)} UTC, ${hypeAmount(sale.paid)} HYPE`}
          height={240}
        />
      </ReportFigure>
    ) : undefined;

  const draw = (chapter: LaunchChapter): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "auction":
        return {
          label: label(),
          caption: "The deploy auction at the read",
          note: noted("The next start is expected, not announced.", data.auction, [cite(data.auction, "the state of the deploy auction")]),
          figure: <LinesTable caption="The deploy auction" head="Prices in HYPE" rows={auctionLines(data)} />,
        };
      case "slots": {
        const s = data.slots.data;
        if (!s) return null;
        const counted = endedSlots(s.rows);
        const list = s.rows.map((row, index) => ({ ...row, open: index === s.rows.length - 1 })).reverse();
        return {
          label: label(),
          caption: `The open slot and the ${formatCount(counted.ended)} before it`,
          note: noted("Prices in HYPE. A slot is sold at most once.", data.slots, [cite(data.slots, "the slots, computed from the state of the auction and its past sales")]),
          figure: <FitTable caption="The latest slots, the open one first" columns={SLOT_COLUMNS} rows={list} rowId={(row) => String(row.startAt)} />,
        };
      }
      case "months": {
        const months = data.months.data?.hype;
        if (!months) return null;
        const sum = (of: "ended" | "atFloor" | "aboveFloor" | "noSale") => months.reduce((total, month) => total + month[of], 0);
        const list: MonthRow[] = [
          ...months.map(({ month, ended, atFloor, aboveFloor, noSale }) => ({ id: String(month), month: monthText(month), ended, atFloor, aboveFloor, noSale })),
          { id: "all", month: "All", ended: sum("ended"), atFloor: sum("atFloor"), aboveFloor: sum("aboveFloor"), noSale: sum("noSale") },
        ];
        return {
          label: label(),
          caption: "Slots that ended, per month",
          note: noted("A slot is counted in the month it started.", data.months, [cite(data.months, salesSource)]),
          figure: <FitTable caption="Slots per month" columns={MONTH_COLUMNS} rows={list} rowId={(row) => row.id} />,
        };
      }
      case "bands":
      case "usdc": {
        const era = data.bands.data?.[chapter.id === "bands" ? "hype" : "usdc"];
        if (!era) return null;
        const unit = chapter.id === "bands" ? "HYPE" : "USDC";
        return {
          label: label(),
          caption: `Sales by price band, ${unit}`,
          note: noted(`A band holds its lower bound, not its upper one. ${unit === "HYPE" ? "The floor is its own band." : "A free sale is its own band."}`, data.bands, [cite(data.bands, salesSource)]),
          figure: <FitTable caption={`Sales by price band, ${unit}`} columns={BAND_COLUMNS} rows={bandRows(era.bands, unit)} rowId={(row) => row.name} />,
        };
      }
      case "outcomes": {
        const o = data.outcomes.data;
        if (!o) return null;
        const list: OutcomeLine[] = o.windows.map((window) => ({ id: window.window, period: WINDOW_LABEL[window.window], ...window }));
        const unmatched = o.windows.find((window) => window.window === "hype")?.unmatched ?? 0;
        return {
          label: label(),
          caption: "What became of the tokens sold, by period",
          note: noted(
            unmatched > 0 ? `${formatCount(unmatched)} ${unmatched === 1 ? "sale" : "sales"} of the HYPE era with no listed token ${unmatched === 1 ? "is" : "are"} not counted.` : "Days are counted back from the read.",
            data.outcomes,
            [cite(data.outcomes, "the spot pairs and their 24 hour volumes, and the past sales")]
          ),
          figure: <FitTable caption="What became of the tokens sold" columns={OUTCOME_COLUMNS} rows={list} rowId={(row) => row.id} />,
        };
      }
      case "price": {
        const units = (["HYPE", "USDC"] as const).map((unit) => ({ unit, list: priceRows(data, unit) })).filter(({ list }) => list.some((row) => row.tokens > 0));
        return {
          label: label(),
          caption: "Tokens trading at the read, by the price paid at the auction",
          note: noted("Each count is out of the tokens sold in the band. The two units are never added.", data.sales, [cite(data.sales, "the past sales with the tokens and their pairs")]),
          figure: (
            <div className="space-y-4">
              {units.map(({ unit, list }) => (
                <FitTable key={unit} caption={`Tokens trading, by price paid in ${unit}`} columns={PRICE_COLUMNS(unit)} rows={list} rowId={(row) => row.name} />
              ))}
            </div>
          ),
        };
      }
      case "unpaired": {
        const u = data.unpaired.data;
        if (!u) return null;
        return {
          label: label(),
          caption: `The tokens sold since ${dayText(u.since)}, no pair first`,
          note: noted("", data.unpaired, [cite(data.unpaired, "the tokens sold in 30 days, their pairs and details")]),
          figure:
            u.rows.length > 0 ? <FitTable caption="Tokens sold in the last 30 days" columns={UNPAIRED_COLUMNS()} rows={u.rows} rowId={(row) => String(row.token.index)} /> : <p className="py-2 text-[13px] text-text-secondary">No token was sold in these days.</p>,
        };
      }
      case "refused": {
        const r = data.refused.data;
        if (!r) return null;
        const list: CauseLine[] = [
          ...r.causes.map((cause) => ({ id: cause.cause, cause: CAUSE_TEXT[cause.cause].name, attempts: cause.attempts, share: cause.attempts / r.refused })),
          { id: "all", cause: "All refused", attempts: r.refused, share: r.refused > 0 ? 1 : null },
          { id: "sold", cause: "Sold", attempts: r.attempts - r.refused, share: null },
        ];
        return {
          label: label(),
          caption: `Purchase attempts, ${refusedDays(r)}`,
          note: noted("A share is of the refused attempts.", data.refused, [cite(data.refused, "the latest deploy actions")]),
          figure: <FitTable caption="Refused purchases by cause" columns={CAUSE_COLUMNS} rows={list} rowId={(row) => row.id} />,
        };
      }
      case "latest": {
        if (!rows) return null;
        const list = reportSales(rows);
        return {
          label: label(),
          caption: `The ${formatCount(list.length)} latest sales`,
          note: noted("", data.sales, [cite(data.sales, "the list of past sales with the tokens and their pairs")]),
          figure: <FitTable caption="The latest sales" columns={SALE_COLUMNS} rows={list} rowId={(row) => `${row.at}-${row.deployer}`} />,
        };
      }
      case "offrule": {
        if (!rows) return null;
        const list = offRuleSales(rows);
        return {
          label: label(),
          caption: "Sales off the rule of the slots",
          note: noted("Prices in HYPE; the rule's price is the one at the instant of the sale, computed.", data.sales, [cite(data.sales, "the list of past sales with the tokens and their pairs")]),
          figure: <FitTable caption="Sales off the rule" columns={OFF_COLUMNS} rows={list} rowId={(row) => `${row.at}-${row.deployer}`} />,
        };
      }
    }
  };

  // Figure 1 is drawn before the chapters, so its source is the first one cited; the chapters come before the list too.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);

  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker="Spot · Launches" title={model.title} deck={model.deck} readAt={new Date(readAt)} findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))} figure={figureOne} sources={sources.list()}>
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            {chapter.part && chapter.part !== drawn[index - 1]?.chapter.part && <h2 className="mt-12 text-[13px] font-semibold uppercase leading-5 tracking-[0.06em] text-text-tertiary">{chapter.part}</h2>}
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <ReportMethod paragraphs={model.method} />
      </ReportSheet>
    </PageSection>
  );
}
