import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdExact, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip4Activity, Hip4ActivityHistory } from "@/services/hip4";
import { pctText } from "../../../hip3/shared/labels";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { categoryText, contractsText } from "../../shared/labels";
import { periodText } from "../panels/HoursPanel";
import { dayWithYear, durationText, hourText, MEASURES, sizeText } from "../labels";
import { coversADay, dayBefore, heldByFirst, hourFacts, partOf } from "../model";

/** The chapters of the Report, in the order of the screen. */
export type Hip4ActivityChapterId = "days" | "steps" | "where" | "hours" | "sizes";

export interface Hip4ActivityReportModel {
  title: string;
  deck: string;
  chapters: Array<ChapterText<Hip4ActivityChapterId>>;
  /** The contents list: each line with the anchor of what backs it. */
  findings: Array<{ id: string; text: string }>;
  method: string[];
}

export const REPORT_ANCHORS = {
  days: "report-days",
  steps: "report-steps",
  where: "report-where",
  hours: "report-hours",
  sizes: "report-sizes",
  method: "report-method",
} as const;

const fills = MEASURES[0].text;

/**
 * The Report of the HIP-4 Activity tab as text, from the two answers the screen holds. A block that was not read leaves
 * its chapter and its findings unwritten. No sentence names a market or a deployer, and the latest fills are not part of
 * it: a sheet is dated, a live list is not.
 */
export function buildHip4ActivityReport(activity: Hip4Activity | null, history: Hip4ActivityHistory | null): Hip4ActivityReportModel {
  const chapters: Array<ChapterText<Hip4ActivityChapterId>> = [];
  const findings: Array<{ id: string; text: string }> = [];
  const add = (chapter: ChapterText<Hip4ActivityChapterId>) => {
    chapters.push(chapter);
    findings.push({ id: REPORT_ANCHORS[chapter.id], text: chapter.title });
  };
  const glance = activity?.glance.data ?? null;
  const days = history?.days.data ?? null;
  const where = activity?.where.data ?? null;
  const traded = activity?.mostTraded.data?.rows ?? [];
  const month = history?.hours.data?.month ?? null;
  const sizes = activity?.sizes.data ?? null;

  if (glance) {
    add({
      id: "days",
      part: "Day by day",
      subject: "Days",
      title: `Over the last ${formatCount(glance.window.days)} complete days, outcome markets had ${fills(glance.sums.fills)} fills, ${formatUsdFigure(glance.sums.buyNotionalUsdc)} of buy notional and ${formatUsdFigure(glance.sums.feesUsdc)} of fees; the day with the most fills was ${formatUtcDay(glance.peak.fills.at)}, with ${fills(glance.peak.fills.value)}.`,
      text: "Fills, buy notional, fees and distinct users are counted per complete UTC day; the day in progress is not in them. Distinct users are addresses of one day and are never added across days.",
    });
  }

  const step = days && days.steps.length > 0 ? days.steps.reduce((latest, entry) => (entry.at > latest.at ? entry : latest)) : null;
  if (step) {
    add({
      id: "steps",
      subject: "Steps",
      title: `On ${dayWithYear(step.at)} the fills were ${fills(step.on.fills)}, against ${fills(step.before.fills)} on ${formatUtcDay(dayBefore(step.at))}, while the buy notional went from ${formatUsdFigure(step.before.buyNotionalUsdc)} to ${formatUsdFigure(step.on.buyNotionalUsdc)}; the cause is not read.`,
      text: "A step is a day the fills at least double and then, over seven days, rise much faster than the buy notional. Figures on the two sides of a step do not count the same kind of day: the hours below are never averaged across one.",
    });
  }

  if (where && where.contracts24h !== null) {
    const first = where.byCategory[0] ?? null;
    const held = heldByFirst(traded, 10);
    const lead = first && first.shareOfContracts !== null ? `; ${categoryText(first.category)} holds ${pctText(first.shareOfContracts)} of them` : "";
    const top = held ? ` and the ${formatCount(held.markets)} markets with the most hold ${pctText(held.share)}` : "";
    add({
      id: "where",
      part: "Where the contracts are",
      subject: "Markets",
      title: `${contractsText(where.contracts24h)} contracts traded in 24 hours on ${formatCount(where.marketsOpen)} open markets${lead}${top}.`,
      text: "A market is a question or an isolated outcome. Its category is the one written in its template, and a deployer is written by the name the registry gives it; Protocol stands for the markets with no deployer in the registry. A title is written by whoever deployed the market and is shown as Hyperliquid gives it.",
    });
  }

  const busiest = month ? hourFacts(month, "fills") : null;
  if (month && busiest) {
    add({
      id: "hours",
      part: "When and how much",
      subject: "Hours",
      title: `The busiest UTC hour is ${hourText(busiest.busiest.hour)}, with a mean of ${fills(busiest.busiest.value)} fills, and the quietest ${hourText(busiest.quietest.hour)}, with ${fills(busiest.quietest.value)}.`,
      text: `The mean of each UTC hour over the complete days of the period: ${periodText(month)}. The lowest and the highest day are written beside each mean.`,
    });
  }

  const single = sizes && sizes.fills > 0 ? sizes.classes[0] : null;
  const singleShare = sizes && single ? partOf(single.fills, sizes.fills) : null;
  if (sizes && single && singleShare !== null) {
    const coverage = coversADay(sizes.coveredMs) ? "the last 24 hours" : `${durationText(sizes.coveredMs)} of the last 24 hours`;
    add({
      id: "sizes",
      subject: "Sizes",
      title: `Of the ${formatCount(sizes.fills)} fills counted over ${coverage}, ${pctText(singleShare)} were of ${sizeText(single)} ${single.max === 1 ? "contract" : "contracts"}; the average fill was ${formatUsdExact(sizes.notionalUsdc / sizes.fills, 2)}.`,
      text: "Every trade line the live feed delivered is counted by the number of contracts on it. It is a count of what was received, not an estimate of what was not.",
    });
  }

  const title = glance
    ? `HIP-4 outcome markets had ${fills(glance.day.fills)} fills and ${formatUsdFigure(glance.day.buyNotionalUsdc)} of buy notional on ${dayWithYear(glance.day.at)}`
    : "Activity on the HIP-4 outcome markets";

  return {
    title,
    deck: "How much is traded on outcome markets: fills, buy notional, fees and users per day, where the contracts are, when in the day and how big a fill is.",
    chapters,
    findings,
    method: [
      "A fill is one user's side of a trade: a trade between two users makes two. A contract is one share of an outcome, never a dollar. Buy notional and fees are in USDC. None of the three is added to another.",
      "The days, the hours and the fill sizes come from HypeDexer, a data indexer; the contracts of the last 24 hours and the list of markets come from Hyperliquid. The two sources are never mixed inside one figure.",
      "A period of the hours never crosses a step. Splits, merges and negations are not trades and are left out of the fills counted.",
      "Not shown: the fills by category or by deployer, the cause of a step, who holds a market and any alert on outcome markets.",
    ],
  };
}
