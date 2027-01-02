import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Settled, Hip4SettledGlance } from "@/services/hip4";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { pctText } from "../../../hip3/shared/labels";
import { partOf } from "../../activity/model";
import { dayText, resultsText, spanText } from "../labels";
import { coverageNotes, daysFacts, historyLine, recurringOnlyNote } from "../model";

/** The words of the Report of the Settled tab, from the answer the screen holds. A chapter is written only when its block was read. */

export type Hip4SettledChapterId = "results" | "days" | "delay" | "awaiting";

export const REPORT_ANCHORS: Readonly<Record<Hip4SettledChapterId | "method", string>> = {
  results: "hip4-settled-report-results",
  days: "hip4-settled-report-days",
  delay: "hip4-settled-report-delay",
  awaiting: "hip4-settled-report-awaiting",
  method: "hip4-settled-report-method",
};

export interface Hip4SettledReportModel {
  title: string;
  deck: string;
  findings: Array<{ id: string; text: string }>;
  chapters: Array<ChapterText<Hip4SettledChapterId>>;
  method: string[];
}

const share = (part: number, total: number) => {
  const value = partOf(part, total);
  return value === null ? "" : ` (${pctText(value)})`;
};

/** A span that never breaks between its number and its unit, for a title read on a narrow sheet. */
const span = (ms: number) => spanText(ms).replaceAll(" ", "\u00a0");

/**
 * The title says whose delay it is: only the results timed to the second have one, and as long as those are all of one
 * category the median is that category's, not the section's.
 */
function titleOf(answer: Hip4Settled, glance: Hip4SettledGlance): string {
  const { medianMs } = glance.delay;
  if (medianMs === null) return `${resultsText(glance.results)} of HIP-4 outcomes are held`;
  const timed = answer.breakdown.data?.byCategory.filter((row) => row.delay.of > 0) ?? [];
  const who = timed.length === 1 && timed[0].category === "recurring" ? "Recurring HIP-4 markets settle" : "The HIP-4 results timed to the second come";
  return `${who} a median ${span(medianMs)} after the closing time`;
}

/** Null when there is no result to write about. */
export function buildHip4SettledReport(answer: Hip4Settled): Hip4SettledReportModel | null {
  const glance = answer.glance.data;
  if (!glance || glance.results === 0) return null;
  const readAt = answer.glance.readAt;
  const { results, byKind, bySource, delay } = glance;
  const chapters: Array<ChapterText<Hip4SettledChapterId>> = [];

  const recurring = answer.breakdown.data?.byCategory.find((row) => row.category === "recurring");
  chapters.push({
    id: "results",
    subject: "Results",
    title: `Of ${resultsText(results)}, ${formatCount(byKind.no)} settled to No, ${formatCount(byKind.yes)} to Yes and ${formatCount(byKind.fraction)} to a fraction`,
    text: `${recurring ? `The protocol's recurring markets give ${formatCount(recurring.results)} of them${share(recurring.results, results)}. ` : ""}Each is counted once, as Hyperliquid settled its outcome.`,
  });

  const days = answer.days.data;
  if (days && days.points.length > 0) {
    const facts = daysFacts(days.points, answer.days.readAt, glance.coverage.followedSince);
    const recurringOnly = recurringOnlyNote(glance, days.points[0].at, answer.days.readAt);
    const partial = days.points.filter((day) => day.partial).length;
    if (facts.busiest) {
      chapters.push({
        id: "days",
        subject: "Days",
        title: `The busiest day gave ${resultsText(facts.busiest.results)}, on ${dayText(facts.busiest.at, answer.days.readAt)}`,
        text: `${resultsText(facts.results)} over ${formatCount(facts.days)} UTC days${facts.average ? `, and a mean of ${facts.average.value.toFixed(1)} a day over the ${formatCount(facts.average.days)} followed whole` : ""}.${recurringOnly ? ` ${recurringOnly}.` : ""}${partial > 0 ? ` ${formatCount(partial)} of these days ${partial === 1 ? "was" : "were"} not followed whole and may miss results.` : ""}`,
      });
    }
  }

  chapters.push({
    id: "delay",
    subject: "Delay",
    title: delay.medianMs === null ? "No result has both a closing time and an instant to the second" : `Half of the results with a delay came within ${span(delay.medianMs)} of the closing time`,
    text: `${resultsText(delay.of)} ${delay.of === 1 ? "has" : "have"} a closing time and an instant given to the second${delay.maxMs === null ? "" : `; the longest took ${span(delay.maxMs)}`}. ${formatCount(bySource.detected)} ${bySource.detected === 1 ? "was" : "were"} only detected and ${bySource.detected === 1 ? "is" : "are"} in no median.`,
  });

  const awaiting = answer.awaiting.data;
  if (awaiting) {
    chapters.push({
      id: "awaiting",
      subject: "Awaiting",
      title:
        awaiting.total === 0
          ? "No open market is past its closing time without a result"
          : `${formatCount(awaiting.total)} of ${formatCount(awaiting.marketsOpen)} open markets ${awaiting.total === 1 ? "awaits its" : "await their"} result`,
      text: awaiting.rows.length > 0 ? `The longest has waited ${span(awaiting.rows[0].waitMs)} since its closing time.` : "Every market past its closing time has left Hyperliquid's list.",
    });
  }

  const history = historyLine(answer);
  return {
    title: titleOf(answer, glance),
    deck: `${resultsText(results)} held, one per outcome, ${formatCount(bySource.provider)} with an instant given to the second.`,
    findings: chapters.map((chapter) => ({ id: REPORT_ANCHORS[chapter.id], text: chapter.title })),
    chapters,
    method: [
      "A result is what Hyperliquid settled an outcome to: Yes, No or a fraction, never the price of a trade. A question gives one result per named outcome, and its unnamed fallback none.",
      "An instant written to the second is HypeDexer's, from the last record it holds of the result. An instant written “by” a minute is only detected: the market was seen gone from Hyperliquid's list and may have settled earlier.",
      "A delay runs from the closing time written in the market's description to an instant given to the second.",
      [history ? `${history.title}: ${history.text}` : "", ...coverageNotes(glance, readAt).map((note) => `${note}.`)].filter(Boolean).join(" "),
    ].filter(Boolean),
  };
}
