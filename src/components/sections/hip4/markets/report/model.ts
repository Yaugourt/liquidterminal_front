import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Markets } from "@/services/hip4";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { pctText } from "../../../hip3/shared/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { closesText, collateralText, contractsText } from "../../shared/labels";
import { spanText } from "../../settled/labels";
import { marketsText } from "../labels";
import { fraction, scheduleFacts } from "../model";
import { assetText, betweenText, oddsFacts, pickLadder } from "../odds";

/** The words of the Report of the Markets tab, from the unfiltered answer. A chapter is written only when its block was read. */

export type Hip4MarketsChapterId = "markets" | "closing" | "odds" | "traded" | "awaiting";

export const REPORT_ANCHORS: Readonly<Record<Hip4MarketsChapterId | "method", string>> = {
  markets: "hip4-markets-report-markets",
  closing: "hip4-markets-report-closing",
  odds: "hip4-markets-report-odds",
  traded: "hip4-markets-report-traded",
  awaiting: "hip4-markets-report-awaiting",
  method: "hip4-markets-report-method",
};

/** How many of the markets with the most contracts the third chapter lists. */
export const TOP_ROWS = 10;

export interface Hip4MarketsReportModel {
  title: string;
  deck: string;
  findings: Array<{ id: string; text: string }>;
  chapters: Array<ChapterText<Hip4MarketsChapterId>>;
  method: string[];
}

const counted = (count: number, one: string, many: string) => `${formatCount(count)} ${count === 1 ? one : many}`;

/** Null when the ribbon was not read, or no market is open. */
export function buildHip4MarketsReport(answer: Hip4Markets): Hip4MarketsReportModel | null {
  const glance = answer.glance.data;
  if (!glance || glance.marketsOpen.total === 0) return null;
  const { marketsOpen, live, closes, awaiting, collateralUsdc, contracts24h } = glance;
  const listed = marketsText(marketsOpen.total);
  const chapters: Array<ChapterText<Hip4MarketsChapterId>> = [];

  const sports = fraction(contracts24h.sports, contracts24h.total);
  const money = [
    collateralUsdc.total === null ? null : `${collateralText(collateralUsdc.total)} of USDC is locked in them as collateral, by our method`,
    contracts24h.total === null ? null : `${contractsText(contracts24h.total)} contracts were traded in 24 hours${sports === null ? "" : `, ${pctText(sports)} of them on sports markets`}`,
  ].filter(Boolean);
  chapters.push({
    id: "markets",
    subject: "Markets",
    title: `${listed} are open on HIP-4: ${counted(marketsOpen.questions, "question", "questions")} and ${counted(marketsOpen.isolated, "isolated outcome", "isolated outcomes")}`,
    text: `${money.length > 0 ? `${money.join(", and ")}.` : "Neither the collateral nor the contracts were read."} The tables count the markets listed by category and by deployer; a deployer with no open market is listed with its 0.`,
  });

  if (answer.schedule.data) {
    const { days, later, noKey } = answer.schedule.data;
    const facts = scheduleFacts(days);
    chapters.push({
      id: "closing",
      subject: "Closing",
      title: `${formatCount(facts.within)} of the ${formatCount(live.total)} live markets close in the next ${formatCount(days.length)} UTC days`,
      text: `${counted(closes.h1, "live market closes", "live markets close")} within an hour and ${formatCount(closes.h24)} within 24 hours. ${counted(later.total, "closes", "close")} later than these days, and ${counted(noKey.total, "writes", "write")} no closing time. For a match the closing time is its start.`,
    });
  }

  const ladder = pickLadder(answer.odds.data?.rows ?? [], null, null);
  if (ladder) {
    const { even, range } = oddsFacts(ladder);
    const name = assetText(ladder.asset);
    const when = `${closesText(ladder.closesAt, answer.odds.readAt)} UTC`;
    chapters.push({
      id: "odds",
      subject: "Odds",
      title: even === null ? `What the quotes say of ${name} on ${when}` : `The quotes put even odds on ${name} ending above ${betweenText(even)} on ${when}`,
      text: `${range === null ? "" : `They give four chances in five of a price between ${betweenText(range.low)} and ${betweenText(range.high)}. `}The markets are those of ${deployerLabel(ladder.deployer)}, which ask whether ${name} is above a level at that time. The odds are the middle of each order book: a quote, not a trade.`,
    });
  }

  const table = answer.table.data;
  const top = table?.rows.slice(0, TOP_ROWS) ?? [];
  if (top.length > 0 && top[0].contracts24h !== null) {
    const held = fraction(
      top.reduce((sum, row) => sum + (row.contracts24h ?? 0), 0),
      contracts24h.total
    );
    chapters.push({
      id: "traded",
      subject: "Contracts",
      title: held === null ? `The ${formatCount(top.length)} markets with the most contracts` : `The ${formatCount(top.length)} markets with the most contracts hold ${pctText(held)} of them`,
      text: "A title is written by whoever deployed the market and is shown as Hyperliquid gives it. A contract is a share of an outcome, not a dollar.",
    });
  }

  const waiting = answer.awaiting.data;
  if (waiting && waiting.total > 0) {
    chapters.push({
      id: "awaiting",
      subject: "Awaiting",
      title: `${formatCount(waiting.total)} of the ${listed} ${waiting.total === 1 ? "awaits its" : "await their"} result`,
      text: waiting.rows.length > 0 ? `Their closing time has passed and Hyperliquid still lists them. The longest has waited ${spanText(waiting.rows[0].delayMs)}.` : "Their closing time has passed and Hyperliquid still lists them.",
    });
  }

  return {
    title: closes.h24 === 0 ? `No live HIP-4 market closes within 24 hours` : `${formatCount(closes.h24)} of the ${formatCount(live.total)} live HIP-4 markets close within 24 hours`,
    deck: `${listed} open, ${formatCount(live.total)} live and ${formatCount(awaiting)} awaiting settlement: when they close, what they trade and what is locked in them.`,
    findings: chapters.map((chapter) => ({ id: REPORT_ANCHORS[chapter.id], text: chapter.title })),
    chapters,
    method: [
      "A market is a question, with its outcomes, or an isolated outcome. It is live until the closing time its description writes, and awaiting settlement once that time has passed while Hyperliquid still lists it. Both are judged at the reading of the market list.",
      "Contracts are shares traded over 24 hours, as Hyperliquid counts them, never dollars. Collateral is the USDC held against the tokens outstanding, by our own method: an estimate.",
      "A last price is the price of the last trade Liquid Terminal's feed received, between 0 and 1. For a question it is the price of one of its outcomes, named with it. It is what somebody paid, not a probability, and a market awaiting settlement shows none.",
    ],
  };
}
