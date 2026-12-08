"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { Legend } from "@/components/socle/Legend";
import { MarketName } from "@/components/socle/DexTag";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { formatCount, formatPct, formatPoints, formatShareFine, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LeaderboardRow, PerpsPositioning, PerpsPositioningHip3Leaderboard, PerpsPositioningLeaderboard, PositioningMember, Hip3LeaderboardRow } from "@/services/perps";
import { hourText } from "../../shared/labels";
import { createSourceList, ReportFigure, readNote, ReportTable, ReportWaiting } from "../../shared/report-parts";
import { Wallet } from "../../shared/Wallet";
import { resultCell } from "../../shared/cells";
import { RankedWallet } from "../cells";
import { oldestRead, pickedByWords, rankingByWords, rankingWindowWords, windowWords } from "../model";
import { buildPositioningReport, REPORT_COINS, REPORT_FIGURE_COINS, REPORT_RANKED, REPORT_WALLETS, reportFacts, type ChapterText } from "./model";

const usd = (value: number | null) => formatUsdFigure(value);
const signedUsd = (value: number | null) => formatUsdFigure(value, { signed: true });
const shareText = (value: number | null, decimals = 1) => formatPct(value, { decimals, fallback: "" });

/** The two sides of a drawing, named under it. */
const SIDES_LEGEND = (
  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
    <Legend items={[{ label: "Long", tone: "native" }, { label: "Short", tone: "muted" }]} />
  </div>
);

/**
 * The Report of the Positioning tab: the same page written on paper, from the answers the screen already holds
 * (the book and the two rankings: no second read). The title is the strongest finding, the contents list the
 * findings, each chapter has its table or figure, then the method, which says what the cohort is and that it is not
 * the market, and the numbered sources with their read times. A block that was not read leaves its chapter unwritten.
 */
export function PositioningReport({ data, ranking, hip3, onRetry }: { data: PerpsPositioning; ranking: PerpsPositioningLeaderboard | null; hip3: PerpsPositioningHip3Leaderboard | null; onRetry: () => void }) {
  const facts = useMemo(() => reportFacts(data, ranking, hip3), [data, ranking, hip3]);
  const model = useMemo(() => buildPositioningReport(data, facts), [data, facts]);
  const readAt = oldestRead(data);
  // No block gives a figure: a short line, not a blank page.
  if (readAt === null || model.chapters.length === 0) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="The cohort holds no position" />;

  const sources = createSourceList();
  const book = (what: string) => sources.cite("book", `HypeDexer, ${what}, with the market contexts of Hyperliquid${readNote(data.totals.readAt)}.`);
  const market = (what: string) => sources.cite("coins", `Hyperliquid, ${what}${readNote(data.coins.readAt)}.`);
  const table = () => sources.cite("history", `Liquid Terminal, hourly table of the cohort's positions, with the wallets from HypeDexer${readNote(data.history.readAt)}.`);
  const ranked = () => sources.cite("ranking", `HypeDexer, ranking of all traders${readNote(ranking?.ranking.readAt)}.`);
  const rankedHip3 = () => sources.cite("hip3", `HypeDexer, ranking of the traders on HIP-3 markets${readNote(hip3?.ranking.readAt)}.`);
  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;

  const draw = (chapter: ChapterText): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "cohort": {
        const b = facts.book;
        if (!b) return null;
        const rows = [
          { id: "long", side: "Long", usd: b.longUsd, positions: b.longPositions, share: b.longShare },
          { id: "short", side: "Short", usd: b.shortUsd, positions: b.shortPositions, share: b.longShare === null ? null : 1 - b.longShare },
          { id: "net", side: "Net, long minus short", usd: b.netUsd, positions: null, share: null },
          { id: "gross", side: "Gross, long plus short", usd: b.grossUsd, positions: b.longPositions + b.shortPositions, share: null },
        ];
        return {
          label: label("table"),
          caption: "What the cohort holds, long and short",
          note: `Share is the part of the cohort's own exposure; the cohort holds ${formatCount(b.markets)} coins and ${formatCount(b.marketsWithHistory)} have an hourly history. Source ${book("wallet states of the cohort")}.`,
          figure: (
            <ReportTable
              caption="The cohort's book by side"
              rows={rows}
              rowId={(row) => row.id}
              columns={[
                { id: "side", header: "Side", width: "minmax(0,1fr)", cell: (row) => row.side },
                { id: "usd", header: "Notional", width: "minmax(80px,auto)", numeric: true, cell: (row) => (row.id === "net" ? formatUsdFigure(row.usd, { signed: true }) : usd(row.usd)) },
                { id: "positions", header: "Positions", width: "minmax(64px,auto)", numeric: true, cell: (row) => (row.positions === null ? null : formatCount(row.positions)) },
                { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => (row.share === null ? null : shareText(row.share)) },
              ]}
            />
          ),
        };
      }
      case "bias": {
        const h = facts.history;
        if (!h) return null;
        const f = h.figures;
        const rows = [
          { id: "first", what: "First hour", point: f.first },
          { id: "last", what: "Last hour", point: f.last },
          { id: "high", what: "Highest", point: f.highest },
          { id: "low", what: "Lowest", point: f.lowest },
        ];
        return {
          label: label("table"),
          caption: `Long share of the cohort, hourly, over ${windowWords(h.hours)}`,
          note: `${formatCount(f.present)} of ${formatCount(f.windowHours)} hours have a row; an hour with none is left empty. Change over the window: ${formatPoints((f.change ?? 0) * 100, { signed: true })} points. Source ${table()}.`,
          figure: (
            <ReportTable
              caption="Hourly long share of the cohort over the window"
              rows={rows}
              rowId={(row) => row.id}
              columns={[
                { id: "what", header: "Hour", width: "minmax(0,1fr)", cell: (row) => row.what },
                { id: "share", header: "Long share", width: "minmax(80px,auto)", numeric: true, cell: (row) => shareText(row.point?.value ?? null) },
                { id: "time", header: "UTC", width: "minmax(120px,auto)", numeric: true, cell: (row) => (row.point ? hourText(row.point.time) : null) },
              ]}
            />
          ),
        };
      }
      case "coins": {
        const c = facts.coins;
        if (!c) return null;
        type CoinRow = (typeof c.rows)[number];
        const columns: DataTableColumn<CoinRow>[] = [
          { id: "coin", header: "Coin", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.coin} /> },
          { id: "long", header: "Long", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.longNotional) },
          { id: "short", header: "Short", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.shortNotional) },
          { id: "net", header: "Net", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatUsdFigure(row.netNotional, { signed: true }) },
          { id: "share", header: "Long share", width: "minmax(72px,auto)", numeric: true, cell: (row) => (row.longShare === null ? null : shareText(row.longShare, 0)) },
          { id: "longOi", header: "Long of OI", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatShareFine(row.longShareOfOi, 1) },
          { id: "shortOi", header: "Short of OI", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatShareFine(row.shortShareOfOi, 1) },
          { id: "wallets", header: "Wallets", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.traderCount) },
        ];
        const largest = [...c.rows].sort((a, b) => b.grossNotional - a.grossNotional).slice(0, REPORT_COINS);
        return {
          label: label("table"),
          caption: `The ${formatCount(largest.length)} largest coins of the cohort, and the coins it leans on most`,
          note: `Long of OI and Short of OI are the cohort's side over the whole market's open interest, not the cohort's own long share. The first table is by exposure, the second holds the six coins the cohort is most net long on and the six it is most net short on. Source ${book("wallet states of the cohort")} and ${market("market snapshot for the open interest")}.`,
          figure: (
            <>
              <ReportTable caption="The largest coins of the cohort by exposure" columns={columns} rows={largest} rowId={(row) => row.coin} />
              <ReportTable caption="The coins the cohort is most net long and most net short on" columns={columns} rows={c.lean} rowId={(row) => `lean:${row.coin}`} />
            </>
          ),
        };
      }
      case "traders": {
        const rows = (data.members.data?.rows ?? []).slice().sort((a, b) => (b.volume24hUsd ?? -1) - (a.volume24hUsd ?? -1)).slice(0, REPORT_WALLETS);
        if (rows.length === 0) return null;
        const columns: DataTableColumn<PositioningMember>[] = [
          { id: "wallet", header: "Wallet", width: "max-content", cell: (row) => <Wallet address={row.address} /> },
          { id: "picked", header: "Picked by", width: "minmax(64px,auto)", cell: (row) => pickedByWords(row.pickedBy) },
          { id: "volume", header: "Volume 24h", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.volume24hUsd) },
          { id: "pnl", header: "Result 24h", width: "minmax(80px,auto)", numeric: true, cell: (row) => resultCell(row.pnl24hUsd) },
          { id: "win", header: "Win rate", width: "minmax(64px,auto)", numeric: true, cell: (row) => (row.winRate24h === null ? null : shareText(row.winRate24h, 0)) },
          { id: "trades", header: "Trades", width: "minmax(56px,auto)", numeric: true, cell: (row) => (row.trades24h === null ? null : formatCount(row.trades24h)) },
        ];
        // What the same wallets hold, in a table of its own: nine columns would not fit the Report's column.
        const holdings: DataTableColumn<PositioningMember>[] = [
          { id: "wallet", header: "Wallet", width: "max-content", cell: (row) => <Wallet address={row.address} /> },
          { id: "gross", header: "Exposure", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.grossNotional) },
          { id: "net", header: "Net", width: "minmax(80px,auto)", numeric: true, cell: (row) => signedUsd(row.netNotional) },
          { id: "positions", header: "Positions", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatCount(row.positions) },
          { id: "account", header: "Account", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.accountValueUsd) },
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(rows.length)} wallets of the cohort with the largest 24 hour volume`,
          note: `Volume, result, win rate and trades are the last 24 hours of each wallet. The second table gives what the same wallets hold at the last reading: exposure is the sum of its open positions, long and short, net is long minus short, positions is how many it holds, and account is its equity. Source ${book("wallet states and 24 hour lists of the cohort")}.`,
          figure: (
            <>
              <ReportTable caption="The wallets of the cohort with the largest volume" columns={columns} rows={rows} rowId={(row) => row.address} />
              <ReportTable caption="What those wallets hold: exposure, net, positions and account value" columns={holdings} rows={rows} rowId={(row) => `holds:${row.address}`} />
            </>
          ),
        };
      }
      case "ranking": {
        const r = facts.ranking;
        const rows = ranking?.ranking.data?.rows.slice(0, REPORT_RANKED) ?? [];
        if (!r || rows.length === 0) return null;
        const columns: DataTableColumn<LeaderboardRow>[] = [
          { id: "rank", header: "#", width: "40px", numeric: true, cell: (row) => formatCount(row.rank) },
          { id: "wallet", header: "Wallet", width: "max-content", cell: (row) => <RankedWallet address={row.address} inCohort={row.inCohort} /> },
          { id: "volume", header: "Volume", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.volumeUsd) },
          { id: "net", header: "Net result", width: "minmax(80px,auto)", numeric: true, cell: (row) => resultCell(row.netPnlUsd) },
          { id: "return", header: "Return", width: "minmax(64px,auto)", numeric: true, cell: (row) => (row.pnlPct === null ? null : formatPct(row.pnlPct, { from: "percent", decimals: 2, signed: true })) },
          { id: "win", header: "Win rate", width: "minmax(64px,auto)", numeric: true, cell: (row) => (row.winRate === null ? null : shareText(row.winRate, 0)) },
        ];
        return {
          label: label("table"),
          caption: `The first ${formatCount(rows.length)} addresses over ${rankingWindowWords(r.window)}, ranked by ${rankingByWords(r.by)}`,
          note: `Net result is the realized result minus fees. Cohort marks the wallets of the cohort. Source ${ranked()}.`,
          figure: <ReportTable caption="The first addresses of the leaderboard" columns={columns} rows={rows} rowId={(row) => row.address} />,
        };
      }
      case "hip3": {
        const rows = hip3?.ranking.data?.rows.slice(0, REPORT_RANKED) ?? [];
        if (rows.length === 0) return null;
        const columns: DataTableColumn<Hip3LeaderboardRow>[] = [
          { id: "rank", header: "#", width: "40px", numeric: true, cell: (row) => formatCount(row.rank) },
          { id: "wallet", header: "Wallet", width: "max-content", cell: (row) => <RankedWallet address={row.address} inCohort={row.inCohort} /> },
          { id: "volume", header: "Volume", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.volumeUsd) },
          { id: "result", header: "Realized result", width: "minmax(88px,auto)", numeric: true, cell: (row) => resultCell(row.realizedPnlUsd) },
          { id: "trades", header: "Trades", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.trades) },
        ];
        return {
          label: label("table"),
          caption: `The first ${formatCount(rows.length)} traders on HIP-3 markets by volume`,
          note: `The provider ranks by volume only, over a rolling window it does not publish. Source ${rankedHip3()}.`,
          figure: <ReportTable caption="The first traders of the HIP-3 leaderboard" columns={columns} rows={rows} rowId={(row) => row.address} />,
        };
      }
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const top = (facts.coins?.rows ?? []).slice().sort((a, b) => b.grossNotional - a.grossNotional).slice(0, REPORT_FIGURE_COINS);
  const titleFigure =
    top.length > 0 ? (
      <ReportFigure label="Figure 1" caption={`The ${formatCount(top.length)} largest coins of the cohort, long and short`} note={`Cohort of top traders, not the market. Source ${book("wallet states of the cohort")}.`}>
        <RankBar
          caption="The largest coins of the cohort by exposure"
          head={["Coin", "", "Exposure", ""]}
          rows={top.map((row) => ({
            id: row.coin,
            label: <MarketName id={row.coin} />,
            segments: [
              { value: row.longNotional, tone: "native" },
              { value: row.shortNotional, tone: "muted" },
            ],
            value: usd(row.grossNotional),
          }))}
        />
        {SIDES_LEGEND}
      </ReportFigure>
    ) : undefined;

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Perpetuals · Positioning"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
        figure={titleFigure}
        sources={sources.list()}
      >
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <section aria-label="Method" className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
          <p className="col-start-2 max-w-[72ch] text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">{model.method}</p>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
