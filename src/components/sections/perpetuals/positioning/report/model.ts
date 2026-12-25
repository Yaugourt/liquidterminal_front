import { formatCount, formatPct, formatPoints, formatShareFine, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LeaderboardBy, LeaderboardWindow, PerpsPositioning, PerpsPositioningHip3Leaderboard, PerpsPositioningLeaderboard, PositioningHours } from "@/services/perps";
import { hourText, marketText } from "../../shared/labels";
import type { ChapterText as SharedChapterText } from "../../shared/report-parts";
import {
  bookFigures,
  coinFacts,
  coinSummary,
  cohortFigures,
  cohortNoun,
  cohortRule,
  hip3Figures,
  historyFigures,
  leanRows,
  memberFigures,
  oiLagMs,
  oldestRead,
  rankingByWords,
  rankingFigures,
  rankingWindowWords,
  windowWords,
  type BookFigures,
  type CoinFacts,
  type CoinSummary,
  type CohortFigures,
  type Hip3Figures,
  type HistoryFigures,
  type MemberFigures,
  type RankingFigures,
} from "../model";

export type PositioningChapterId = "cohort" | "bias" | "coins" | "traders" | "ranking" | "hip3";
export type ChapterText = SharedChapterText<PositioningChapterId>;

/** Coins of the Report's table of the largest, and of the figure under the title. */
export const REPORT_COINS = 15;
export const REPORT_FIGURE_COINS = 8;
/** Wallets of the Report's table of the cohort, and rows of its tables of the rankings. */
export const REPORT_WALLETS = 10;
export const REPORT_RANKED = 10;

/** What the history chapter says about its series: the window it was read for. */
export interface ReportHistory {
  hours: PositioningHours;
  figures: HistoryFigures;
  readAt: number | null;
}

/** Everything the Report draws, worked out from the answers once. A block that was not read gives `null`: its chapter is not written. */
export interface PositioningReportFacts {
  hours: PositioningHours;
  book: BookFigures | null;
  cohort: CohortFigures | null;
  history: ReportHistory | null;
  coins: { rows: CoinFacts[]; summary: CoinSummary; lean: CoinFacts[]; oiLagMs: number | null } | null;
  members: { figures: MemberFigures } | null;
  ranking: { window: LeaderboardWindow; by: LeaderboardBy; figures: RankingFigures; readAt: number | null } | null;
  hip3: { figures: Hip3Figures; readAt: number | null } | null;
}

export interface PositioningReportModel {
  title: string;
  deck: string;
  chapters: ChapterText[];
  method: string;
}

/** The facts of the Report: each one only from the block that gives it, so a block that is missing leaves its chapter out. */
export function reportFacts(answer: PerpsPositioning, ranking: PerpsPositioningLeaderboard | null, hip3: PerpsPositioningHip3Leaderboard | null): PositioningReportFacts {
  const rankingData = ranking?.ranking.data ?? null;
  const hip3Data = hip3?.ranking.data ?? null;
  const coinRows = answer.coins.data ? coinFacts(answer.coins.data) : null;
  const history = answer.history.data ? historyFigures(answer.history.data, "share") : null;
  return {
    hours: answer.hours,
    book: answer.totals.data ? bookFigures(answer.totals.data) : null,
    cohort: answer.cohort.data ? cohortFigures(answer.cohort.data, answer.members.data?.rows ?? null) : null,
    history: history ? { hours: answer.hours, figures: history, readAt: answer.history.readAt } : null,
    coins: coinRows && answer.coins.data ? { rows: coinRows, summary: coinSummary(coinRows), lean: leanRows(coinRows), oiLagMs: oiLagMs(answer.coins.data, answer.totals.readAt) } : null,
    members: answer.members.data ? { figures: memberFigures(answer.members.data.rows) } : null,
    ranking: ranking && rankingData ? { window: ranking.window, by: ranking.by, figures: rankingFigures(rankingData), readAt: ranking.ranking.readAt } : null,
    hip3: hip3Data ? { figures: hip3Figures(hip3Data), readAt: hip3?.ranking.readAt ?? null } : null,
  };
}

const usd = (value: number | null) => formatUsdFigure(value);
const signedUsd = (value: number | null) => formatUsdFigure(value, { signed: true });
const shareText = (value: number | null, decimals = 1) => formatPct(value, { decimals, fallback: "" });
const count = (value: number | null) => formatCount(value);
const points = (change: number) => `${formatPoints(change * 100, { signed: true })} points`;

/** The Report of the tab, from the same reads as the screen. */
export function buildPositioningReport(answer: PerpsPositioning, facts: PositioningReportFacts): PositioningReportModel {
  const chapters: ChapterText[] = [];
  const { book, cohort, history, coins, members, ranking, hip3 } = facts;
  const noun = cohortNoun(answer.cohort.data);

  if (book) {
    chapters.push({
      id: "cohort",
      subject: "The cohort",
      title: `The ${noun} hold ${usd(book.longUsd)} long and ${usd(book.shortUsd)} short, ${shareText(book.longShare)} of their exposure on the long side.`,
      text: `The cohort is ${cohortRule(answer.cohort.data)}, read on native perpetuals only: ${count(book.scanned)} of its ${count(book.size)} wallets were read. Together they hold ${count(book.longPositions + book.shortPositions)} open positions on ${count(book.markets)} coins, ${usd(book.grossUsd)} in all, ${usd(book.perWallet)} a wallet, and the net is ${signedUsd(book.netUsd)}. ${book.largest ? `${marketText(book.largest.coin)} is the largest coin with ${usd(book.largest.grossUsd)}, ${shareText(book.largest.share)} of the exposure, and the ten largest coins hold ${shareText(book.top10Share)}.` : ""} These are the positions of those wallets, not of the market.`,
    });
  }
  if (history && history.figures.change !== null && history.figures.first && history.figures.last) {
    const f = history.figures;
    chapters.push({
      id: "bias",
      subject: "Net bias",
      title: `The long share of the ${noun} went from ${shareText(f.first?.value ?? null)} to ${shareText(f.last?.value ?? null)} over ${windowWords(history.hours)}, ${points(f.change ?? 0)}.`,
      text: `Over ${windowWords(history.hours)} the cohort's long share was highest at ${shareText(f.highest?.value ?? null)} (${f.highest ? hourText(f.highest.time) : ""}) and lowest at ${shareText(f.lowest?.value ?? null)} (${f.lowest ? hourText(f.lowest.time) : ""}); it was above half in ${count(f.hoursAboveHalf)} of ${count(f.present)} hours. The share is long over long plus short of the cohort's own positions, so a move can come from a change of wallets as well as from a change of mind.${f.moves ? ` Over the hours that record the cohort, ${count(f.moves.entered)} wallets came in and ${count(f.moves.left)} went out.` : ""}`,
    });
  }
  if (coins && coins.summary.largest) {
    const lead = coins.summary.largest;
    chapters.push({
      id: "coins",
      subject: "Coins",
      title: `${marketText(lead.coin)} holds ${shareText(lead.shareOfBook)} of the cohort's exposure; ${count(coins.summary.netLong)} coins are net long and ${count(coins.summary.netShort)} net short.`,
      text: `The cohort holds ${count(coins.summary.coins)} coins; ${count(coins.summary.oneTrader)} of them are held by one wallet only and ${count(coins.summary.withHistory)} have three wallets or more, enough for an hourly history. On ${marketText(lead.coin)} it is long ${usd(lead.longNotional)} and short ${usd(lead.shortNotional)}${lead.longShareOfOi !== null && lead.shortShareOfOi !== null ? `, which is ${formatShareFine(lead.longShareOfOi, 1)} and ${formatShareFine(lead.shortShareOfOi, 1)} of the market's open interest on each side` : ""}. Net is long minus short, a side and neither good nor bad.`,
    });
  }
  if (members) {
    const f = members.figures;
    chapters.push({
      id: "traders",
      subject: "Who they are",
      title: `The ${count(f.count)} wallets of the cohort traded ${usd(f.volumeUsd)} over 24 hours with a result of ${signedUsd(f.pnlUsd)}${cohort && cohort.onBoth !== null ? `; ${count(cohort.onBoth)} are on both lists` : ""}.`,
      text: `The cohort takes the wallets with the largest 24 hour volume first, then the best 24 hour results${cohort ? `: ${count(cohort.onVolumeList)} are on the volume list, ${count(cohort.onResultList)} on the result list${cohort.onBoth === null ? "" : `, ${count(cohort.onBoth)} on both`}` : ""}. The volume and the result are the last 24 hours of each wallet. The cohort is picked again at every reading, so it changes from one hour to the next.`,
    });
  }
  if (ranking) {
    const f = ranking.figures;
    chapters.push({
      id: "ranking",
      subject: "Leaderboard",
      title: `Over ${rankingWindowWords(ranking.window)}, ranked by ${rankingByWords(ranking.by)}, ${count(f.inCohort)} of the first ${count(f.rows)} addresses are in the cohort.`,
      text: `The provider ranks ${count(f.total)} addresses over ${rankingWindowWords(ranking.window)}; the first ${count(f.rows)} traded ${usd(f.volumeUsd)} with a net result of ${signedUsd(f.netPnlUsd)}. The ranking covers all traders, not only the cohort; the net result is the realized result minus fees.`,
    });
  }
  if (hip3) {
    const f = hip3.figures;
    chapters.push({
      id: "hip3",
      subject: "HIP-3 leaderboard",
      title: `The first ${count(f.rows)} traders on HIP-3 markets traded ${usd(f.volumeUsd)}, ${count(f.inCohort)} of them are in the cohort.`,
      text: `The provider ranks these traders by volume on every HIP-3 DEX over a rolling window it does not publish. The cohort is read on native perpetuals only, so a wallet that is both in the cohort and in this ranking trades the two kinds of market.`,
    });
  }

  // The title is the first finding that says what the cohort holds, with the move of its bias when the history gives one.
  const move = history?.figures.change ?? null;
  const title = book
    ? `The ${noun} are ${shareText(book.longShare)} long${move !== null && Math.abs(move) >= 0.05 && history ? `, ${points(move)} over ${windowWords(history.hours)}` : ""}: ${usd(book.longUsd)} long against ${usd(book.shortUsd)} short`
    : "Positioning of the top traders on Hyperliquid perpetuals";
  const deck = "What a cohort of the largest and best traders of Hyperliquid perpetuals holds, long and short, how its bias moved, on which coins, and who they are. The figures are about that cohort, not about the whole market.";
  return { title, deck, chapters, method: methodNote(answer, facts) };
}

function methodNote(answer: PerpsPositioning, facts: PositioningReportFacts): string {
  const noun = cohortNoun(answer.cohort.data);
  const parts = [
    `The cohort is ${noun}: ${cohortRule(answer.cohort.data)}. It is a construct of ours, picked again at every reading, and it is not the market: every figure of the chapters on the book, the bias, the coins and the wallets is about those wallets only, on native perpetuals, and none is a figure of all traders.`,
    "A long share is the long notional over long plus short of the cohort's own positions. A share of open interest is the cohort's long (or short) notional over the whole market's open interest, a different figure that is always smaller. Net is long minus short.",
    "The book and the wallets come from the provider's wallet states, read for each wallet of the cohort; the open interest behind the shares comes from the market snapshot of Hyperliquid, which has its own read time. The history is the net bias that our hourly table stores, with an empty hour left empty and never filled in; a coin needs three wallets to have a row.",
    "The two leaderboards are the provider's own rankings of all traders, computed while someone watches this page; a wallet is marked when it is one of the cohort of the last reading.",
  ];
  if (facts.history === null) parts.push("The hourly history is not available yet, so this Report has no chapter on the bias.");
  if (facts.members === null) parts.push("The list of wallets is not available, so this Report has no chapter on who they are.");
  if (facts.ranking === null) parts.push("The leaderboard was not ready when this Report was written, so it has no chapter on it.");
  if (facts.hip3 === null) parts.push("The HIP-3 leaderboard was not ready when this Report was written, so it has no chapter on it.");
  return parts.join(" ");
}

export { oldestRead };
