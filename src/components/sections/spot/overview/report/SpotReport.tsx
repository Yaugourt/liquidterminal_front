"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatReadTime, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpGap } from "@/services/spot/perp-gap";
import { perpGapChapter } from "../candles/chapter";
import type { SpotDayPoint, SpotDeployRow, SpotMover, SpotOverview, SpotQuoteRow, SpotTokenRow } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { changeText, pctText } from "../../../hip3/shared/labels";
import { bridgedWaiting, Missing } from "../../shared/cells";
import { capColumnShown } from "../../shared/cap-column";
import { capReason, capReasonsByGroup, hypeAmount, priceText, shareText } from "../../shared/labels";
import { noted, ReportMethod, sourceText } from "../../shared/report-parts";
import { FitTable, LinesTable, type Line } from "../../shared/report-tables";
import { deployedCell, paidCell, volumeCell } from "../deployCells";
import { auctionPrice } from "../../shared/auction";
import { bridgedState, oldestReadAt } from "../model";
import { buildSpotReport, type SpotChapter } from "./model";
import { PairLinks, TokenLink } from "../../shared/TokenLink";
import { bridgedReady } from "../../shared/figures";

const share = (value: number | null) => (value === null ? <NoData reason="There is no volume to take a share of" /> : shareText(value));
const sum = (points: readonly SpotDayPoint[], value: (point: SpotDayPoint) => number) => points.reduce((total, point) => total + value(point), 0);

/** One row of the table of days: a day, or a sum of seven. */
interface DayRow {
  id: string;
  label: string;
  hypeUsdc: number;
  others: number;
}

const money = (header: string, id: string, value: (row: DayRow) => number, fold: number): FitColumn<DayRow> => ({ id, header, width: track(68), need: 68, fold, numeric: true, cell: (row) => formatUsdFigure(value(row)) });
const DAY_COLUMNS: ReadonlyArray<FitColumn<DayRow>> = [
  { id: "day", header: "UTC day", width: track(96, true), need: 96, fold: 0, cell: (row) => row.label },
  money("HYPE/USDC", "hype", (row) => row.hypeUsdc, 0),
  money("Others", "others", (row) => row.others, 1),
  money("Total", "total", (row) => row.hypeUsdc + row.others, 0),
];

const MOVER_COLUMNS: ReadonlyArray<FitColumn<SpotMover>> = [
  { id: "pair", header: "Pair", width: track(88, true), need: 88, fold: 0, cell: (row) => <PairLinks pair={row} className="truncate" /> },
  { id: "price", header: "Price", width: track(72), need: 72, fold: 1, numeric: true, cell: (row) => priceText(row.price) },
  { id: "change", header: "Change", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => changeText(row.change24h) },
  { id: "volume", header: "Volume", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => formatUsdFigure(row.volume24h) },
];

function capCell(row: SpotTokenRow) {
  const reason = capReason(row.marketCap);
  if (row.marketCap.usd !== null) return formatUsdFigure(row.marketCap.usd);
  return reason ? <Missing word={reason.short} reason={reason.long} /> : <NoData reason="The market cap is not computed" />;
}

const tokenColumns = (withCap: boolean): ReadonlyArray<FitColumn<SpotTokenRow>> => [
  { id: "token", header: "Token", width: track(84, true), need: 84, fold: 0, cell: (row) => <TokenLink token={row.token} className="truncate" /> },
  { id: "volume", header: "Volume", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => formatUsdFigure(row.volume24h) },
  { id: "share", header: "Share", width: track(56), need: 56, fold: 1, numeric: true, cell: (row) => share(row.share) },
  ...(withCap ? [{ id: "cap", header: "Market cap", width: track(124), need: 124, fold: 0, numeric: true, cell: capCell }] : []),
];

const QUOTE_COLUMNS: ReadonlyArray<FitColumn<SpotQuoteRow>> = [
  { id: "quote", header: "Quote", width: track(76, true), need: 76, fold: 0, cell: (row) => <TokenLink token={row.token} className="truncate" /> },
  { id: "pairs", header: "Pairs", width: track(48), need: 48, fold: 0, numeric: true, cell: (row) => formatCount(row.pairs) },
  { id: "trading", header: "Trading", width: track(56), need: 56, fold: 2, numeric: true, cell: (row) => formatCount(row.activePairs) },
  { id: "volume", header: "Volume", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => formatUsdFigure(row.volume24h) },
  { id: "share", header: "Share", width: track(56), need: 56, fold: 1, numeric: true, cell: (row) => share(row.share) },
];

const deployColumns = (readAt: number | null): ReadonlyArray<FitColumn<SpotDeployRow>> => [
  { id: "token", header: "Token", width: track(72, true), need: 72, fold: 0, cell: (row) => <TokenLink token={row.token} className="truncate" /> },
  { id: "paid", header: "Paid, HYPE", width: track(76), need: 76, fold: 1, numeric: true, cell: paidCell },
  { id: "deployed", header: "Deployed", width: track(88), need: 88, fold: 0, numeric: true, cell: (row) => deployedCell(row, readAt) },
  { id: "volume", header: "Volume, 24h", width: track(88), need: 88, fold: 0, numeric: true, cell: volumeCell },
];

/**
 * The Report of the Spot Overview: the same page written on paper, from the answer the screen already holds (no second
 * read). The title is the strongest finding, Figure 1 the largest tokens, then one chapter per subject with its table,
 * the method and the numbered sources with their read times. A block that was not read leaves its chapter unwritten.
 */
export function SpotReport({ data, perpGap, onRetry }: { data: SpotOverview; perpGap: PerpGap | null; onRetry: () => void }) {
  const model = useMemo(() => buildSpotReport(data), [data]);
  const readAt = oldestReadAt(data);
  if (model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report yet" />;

  const sources = createSourceList();
  const cite = (key: keyof Omit<SpotOverview, "asOf">, what: string) => sources.cite(key, sourceText(what, data[key]));
  const marketSource = () => cite("glance", "the list of the spot pairs and their 24 hour figures");
  const counters = { table: 0 };
  const label = () => `Table ${++counters.table}`;

  const tokens = data.tokens.data;
  const topMax = Math.max(1, ...(tokens?.rows.map((row) => row.volume24h) ?? []));
  const figureOne =
    tokens && tokens.rows.length > 0 ? (
      <ReportFigure label="Figure 1" caption={`The ${formatCount(tokens.rows.length)} largest tokens by 24 hour volume`} note={noted("All the pairs of a token summed.", data.tokens, [cite("tokens", "the volumes and market caps by token")])}>
        <RankBar
          caption="The largest tokens by 24 hour volume"
          head={["Token", "", "Volume", "Share"]}
          rows={tokens.rows.map((row) => ({ id: String(row.token.index), label: <TokenLink token={row.token} />, segments: [{ value: row.volume24h, tone: "hip3" }], value: formatUsdFigure(row.volume24h), share: share(row.share) }))}
          max={topMax}
        />
      </ReportFigure>
    ) : undefined;

  const draw = (chapter: SpotChapter): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "glance": {
        const g = data.glance.data;
        if (!g) return null;
        const fees = data.fees.data;
        const rows: Line[] = [
          { id: "volume", label: "Volume, 24h", value: formatUsdFigure(g.volume24h) },
          ...(g.largestPair ? [{ id: "largest", label: <><PairLinks pair={g.largestPair} />, 24h</>, value: formatUsdFigure(g.largestPair.volume24h) }] : []),
          { id: "active", label: "Pairs that traded", value: formatCount(g.pairs.active) },
          { id: "idle", label: "Pairs with no trade", value: formatCount(g.pairs.total - g.pairs.active) },
          { id: "tokens", label: "Tokens", value: formatCount(g.tokens.total) },
          { id: "withPair", label: "Tokens with a pair", value: formatCount(g.tokens.withPair) },
          { id: "hype", label: "HYPE, share of spot volume", value: share(g.hype.share) },
          { id: "top5", label: "Top 5 tokens, share of spot volume", value: share(g.top5.share) },
          { id: "fees", label: "Spot fees, about 24h", value: fees ? formatUsdFigure(fees.spotUsd) : <Missing word="not read" reason="The fees are not read" /> },
          ...(fees && fees.shareOfAllFees !== null ? [{ id: "feeShare", label: "Spot fees, share of all fees", value: pctText(fees.shareOfAllFees) }] : []),
        ];
        const numbers = [marketSource(), ...(fees ? [cite("fees", `the cumulative fee counters, from ${formatReadTime(fees.from, "stamp")} to ${formatReadTime(fees.to, "stamp")}`)] : [])];
        return { label: label(), caption: "The spot market in 24 hours", note: noted("Outcome and perpetual markets are not counted.", data.glance, numbers), figure: <LinesTable caption="The spot market in 24 hours" head="Measure" rows={rows} /> };
      }
      case "days": {
        const d = data.days.data;
        if (!d) return null;
        const week = d.points.slice(-7);
        const before = d.points.slice(-14, -7);
        const seven = (id: string, name: string, points: readonly SpotDayPoint[]): DayRow => ({ id, label: name, hypeUsdc: sum(points, (p) => p.hypeUsdc), others: sum(points, (p) => p.others) });
        const rows: DayRow[] = [
          ...[...week].reverse().map((point) => ({ id: String(point.at), label: formatUtcDay(point.at), hypeUsdc: point.hypeUsdc, others: point.others })),
          seven("week", `Last ${formatCount(week.length)} days`, week),
          ...(before.length === 7 ? [seven("before", "7 days before", before)] : []),
        ];
        const held = d.pairsRead === d.pairsTotal ? "All the pairs are held." : `Holds ${formatCount(d.pairsRead)} of ${formatCount(d.pairsTotal)} pairs.`;
        return {
          label: label(),
          caption: `Volume by day, the last ${formatCount(week.length)} full days`,
          note: noted(`${held} A day is a UTC day.`, data.days, [cite("days", "the daily candles of the spot pairs")]),
          figure: <FitTable caption="Volume by day" columns={DAY_COLUMNS} rows={rows} rowId={(row) => row.id} />,
        };
      }
      case "movers": {
        const floor = data.movers.data?.floors[0];
        if (!floor) return null;
        return {
          label: label(),
          caption: "The largest rises and falls in 24 hours",
          note: noted(`Pairs with at least ${formatUsdFigure(floor.minVolumeUsd)} of volume. The change is the price against the price 24 hours before.`, data.movers, [cite("movers", "the 24 hour changes of the spot pairs")]),
          figure: <FitTable caption="The largest rises and falls" columns={MOVER_COLUMNS} rows={[...floor.gainers, ...floor.losers]} rowId={(row) => row.coin} />,
        };
      }
      case "tokens": {
        if (!tokens) return null;
        const withCap = capColumnShown(tokens.rows.map((row) => row.marketCap.usd));
        const verified = tokens.rows.flatMap((row) => (row.marketCap.usd === null ? [] : [`${row.token.name} ${formatUsdFigure(row.marketCap.usd)}`]));
        const none = capReasonsByGroup(tokens.rows);
        const note = [!withCap && verified.length > 0 ? `Verified market caps: ${verified.join(", ")}.` : "", none.length > 0 ? `No market cap. ${none.join(". ")}.` : ""].filter(Boolean).join(" ");
        return {
          label: label(),
          caption: `The ${formatCount(tokens.rows.length)} largest tokens by 24 hour volume`,
          note: noted(note, data.tokens, [cite("tokens", "the volumes and market caps by token")]),
          figure: <FitTable caption="The largest tokens" columns={tokenColumns(withCap)} rows={tokens.rows} rowId={(row) => String(row.token.index)} />,
        };
      }
      case "quotes": {
        const q = data.quotes.data;
        if (!q) return null;
        const left = q.unpricedPairs > 0 ? `${formatCount(q.unpricedPairs)} ${q.unpricedPairs === 1 ? "pair is" : "pairs are"} left out: the quote has no price against USDC.` : "";
        return { label: label(), caption: "The quote assets of the spot market", note: noted(left, data.quotes, [cite("quotes", "the quote assets and their prices against USDC")]), figure: <FitTable caption="The quote assets" columns={QUOTE_COLUMNS} rows={q.rows} rowId={(row) => String(row.token.index)} /> };
      }
      case "bridged": {
        const b = data.bridged.data;
        if (!b) return null;
        if (!bridgedReady(b)) {
          const waiting: Line[] = [
            { id: "share", label: "Share of spot volume", value: bridgedWaiting },
            { id: "tokens", label: "Bridged tokens", value: bridgedWaiting },
          ];
          return { label: label(), caption: "The bridged assets in short", note: noted("A token is bridged when a known bridge deployer deployed it.", data.bridged, [cite("bridged", "the deployers of the tokens")]), figure: <LinesTable caption="The bridged assets in short" head="Measure" rows={waiting} /> };
        }
        if (bridgedState(b) === "unread") return null;
        const atLeast = bridgedState(b) === "floor" ? ", at least" : "";
        const rows: Line[] = [
          { id: "share", label: `Share of spot volume${atLeast}`, value: share(b.share) },
          { id: "volume", label: `Volume, 24h${atLeast}`, value: formatUsdFigure(b.volume24h) },
          { id: "tokens", label: "Bridged tokens", value: `${formatCount(b.tokens)}${b.deployerUnread > 0 ? "+" : ""}` },
          { id: "traded", label: "Traded in 24h", value: formatCount(b.activeTokens) },
          { id: "deployers", label: "Known bridge deployers", value: formatCount(b.knownDeployers) },
          ...(b.deployerUnread > 0 ? [{ id: "unread", label: "Tokens with no deployer read", value: formatCount(b.deployerUnread) }] : []),
        ];
        return { label: label(), caption: "The bridged assets in short", note: noted("A token is bridged when a known bridge deployer deployed it.", data.bridged, [cite("bridged", "the deployers of the tokens")]), figure: <LinesTable caption="The bridged assets in short" head="Measure" rows={rows} /> };
      }
      case "launches": {
        const d = data.deploys.data;
        const a = data.auction.data;
        const price = a ? auctionPrice(a) : null;
        const lines: Line[] =
          a && price
            ? [
                { id: "price", label: price.state === "sold" ? "Sold for, HYPE" : "Price at the read, HYPE", value: price.value === null ? <Missing word="not read" reason="The price of the slot is not read" /> : hypeAmount(price.value) },
                { id: "opened", label: "Slot opened", value: formatReadTime(a.startAt, "stamp") },
                { id: "ends", label: "Slot ends", value: formatReadTime(a.endAt, "stamp") },
                { id: "start", label: "Start price, HYPE", value: hypeAmount(a.startHype) },
                { id: "floor", label: "Floor, HYPE", value: hypeAmount(a.floorHype) },
                { id: "sales", label: "Sales, 30 days", value: a.sales30d === null ? <Missing word="not read" reason="The list of sales is not read" /> : formatCount(a.sales30d) },
                { id: "atFloor", label: "Sales at the floor, 30 days", value: a.atFloor30d === null ? <Missing word="not read" reason="The list of sales is not read" /> : formatCount(a.atFloor30d) },
              ]
            : [];
        if (!d && !a) return null;
        const numbers = [...(d ? [cite("deploys", "the details of the newest tokens")] : []), ...(a ? [cite("auction", "the state of the deploy auction and its past sales")] : [])];
        return {
          label: label(),
          caption: "The latest deploys and the deploy auction",
          note: noted("Ages are counted from the read.", d ? data.deploys : data.auction, numbers),
          figure: (
            <div className="space-y-4">
              {d && <FitTable caption="The latest deploys" columns={deployColumns(data.deploys.readAt)} rows={d.rows} rowId={(row) => String(row.token.index)} />}
              {a && <LinesTable caption="The deploy auction" head="Deploy auction" rows={lines} />}
            </div>
          ),
        };
      }
    }
  };

  // Figure 1 is drawn before the chapters, so its source is the first one cited; the chapters come before the list too.
  const drawn: { chapter: { id: string; subject: string; title: string; text: string; part?: string }; figure: ReturnType<typeof draw> }[] = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  drawn.push(...perpGapChapter(perpGap, sources.cite, label));

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Spot · Overview"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
        figure={figureOne}
        sources={sources.list()}
      >
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            {chapter.part && <h2 className="mt-12 text-[13px] font-semibold uppercase leading-5 tracking-[0.06em] text-text-tertiary">{chapter.part}</h2>}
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
