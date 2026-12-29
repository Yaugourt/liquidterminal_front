import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Overview } from "@/services/hip4";
import { pctText } from "../../../hip3/shared/labels";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { categoryText, closesText, collateralText, contractsText } from "../../shared/labels";
import { topCategory, topDeployer } from "../model";

/** The chapters of the Report, in the order of the screen. */
export type Hip4ChapterId = "markets" | "contracts" | "collateral" | "category" | "deployer" | "closing" | "next";

export type Hip4Chapter = ChapterText<Hip4ChapterId>;

export interface Hip4ReportModel {
  title: string;
  deck: string;
  chapters: Hip4Chapter[];
  method: string[];
}

const plural = (n: number, one: string, many: string) => `${formatCount(n)} ${n === 1 ? one : many}`;

/**
 * The Report of the HIP-4 Overview as text: one chapter per block that was read, each with its finding (also its title and
 * a line of the contents) and a sentence of prose, then the method. A block that was not read leaves its chapter unwritten.
 * A market title is third-party data: it appears in the tables only, never in a finding, a title or a sentence of the
 * Report. Tables are drawn by the component from the same data.
 */
export function buildHip4Report(data: Hip4Overview, withOdds = false): Hip4ReportModel {
  const chapters: Hip4Chapter[] = [];
  const g = data.glance.data;
  const traded = data.mostTraded.data;
  const category = topCategory(data.byCategory);
  const deployer = topDeployer(data.byDeployer);
  const closing = data.closingSoon.data;
  const total = g?.marketsOpen.total ?? 0;

  if (g) {
    chapters.push({
      id: "markets",
      subject: "Open markets",
      title: `${plural(total, "market is", "markets are")} open: ${plural(g.marketsOpen.questions, "question", "questions")} and ${plural(g.marketsOpen.isolated, "isolated outcome", "isolated outcomes")}, with ${plural(g.outcomesOpen, "outcome", "outcomes")} in all.`,
      text: "A market is a question or an isolated outcome. The outcomes that belong to a question are counted in it, not again as markets.",
    });
  }
  if (g && traded && g.contracts24h !== null && g.top10Share !== null && traded.byContracts.length > 0) {
    chapters.push({
      id: "contracts",
      subject: "Contracts",
      title: `${contractsText(g.contracts24h)} contracts were traded in 24 hours, and the ten markets with the most contracts hold ${pctText(g.top10Share)} of them.`,
      text: "Contracts are shares of an outcome, never dollars. The list is ordered by contracts, and by nothing else.",
    });
  }
  const collateral = g?.collateralUsdc.value ?? null;
  if (g && traded && collateral !== null && traded.byCollateral.length > 0) {
    const sum = traded.byCollateral.reduce<number | null>((acc, row) => (acc === null || row.collateralUsdc === null ? null : acc + row.collateralUsdc), 0);
    chapters.push({
      id: "collateral",
      subject: "Collateral",
      title: `${collateralText(collateral)} of collateral, in USDC, is locked in the open markets${sum !== null && collateral > 0 ? `, and the ten markets with the most collateral hold ${pctText(sum / collateral)} of it` : ""}.`,
      text: "The collateral is in USDC and comes from Liquid Terminal's own method. The list is ordered by collateral, and by nothing else.",
    });
  }
  if (category && data.byCategory.data) {
    const rows = data.byCategory.data.rows;
    chapters.push({
      id: "category",
      subject: "By category",
      title: `${categoryText(category.category)} holds ${pctText(category.shareOfContracts as number)} of the contracts, in ${formatCount(category.marketsOpen)} of the ${formatCount(total)} open markets.`,
      text: `The open markets fall in ${plural(rows.length, "category", "categories")}. A category is what the market's template is about.`,
    });
  }
  if (deployer && data.byDeployer.data) {
    const withMarkets = data.byDeployer.data.rows.filter((row) => row.marketsOpen > 0).length;
    chapters.push({
      id: "deployer",
      subject: "By deployer",
      title: `The deployer ${deployer.deployer} holds ${pctText(deployer.shareOfContracts as number)} of the contracts, in ${formatCount(deployer.marketsOpen)} of the open markets.`,
      text: `${plural(withMarkets, "deployer has", "deployers have")} open markets. The name protocol stands for the recurring markets Hyperliquid runs itself.`,
    });
  }
  if (g) {
    const { closes } = g;
    chapters.push({
      id: "closing",
      subject: "Closing windows",
      title: `${plural(closes.h1, "market closes", "markets close")} within 1 hour, ${formatCount(closes.h24)} within 24 hours and ${formatCount(closes.d7)} within 7 days; ${formatCount(closes.later)} close later, ${formatCount(closes.noKey)} give no closing time and ${formatCount(g.awaiting)} ${g.awaiting === 1 ? "awaits" : "await"} settlement.`,
      text: "The three windows are cumulative: each contains the one before. Within 7 days, later, no closing time and awaiting settlement make every open market once.",
    });
  }
  const first = closing?.rows[0];
  if (closing && first && first.closesAt !== null) {
    chapters.push({
      id: "next",
      subject: "Next closings",
      title: `The next closing time is ${closesText(first.closesAt, data.asOf.marketsAt ?? data.closingSoon.readAt)} UTC, and ${plural(closing.rows.length, "closing time is", "closing times are")} listed.`,
      text: "The list is ordered by closing time. In is counted from the read.",
    });
  }

  const title = g ? (g.contracts24h !== null ? `${plural(total, "HIP-4 market is", "HIP-4 markets are")} open and ${contractsText(g.contracts24h)} contracts were traded in 24 hours` : `${plural(total, "HIP-4 market is", "HIP-4 markets are")} open`) : "HIP-4 outcome markets";
  return {
    title,
    deck: "How many outcome markets are open, what they trade and lock, where they sit and which close next.",
    chapters,
    method: [
      "The markets, their templates, and the 24 hour volume and tokens in circulation of every outcome are Hyperliquid's, read by Liquid Terminal about once a minute (the templates once an hour) and dated in the sources. Contracts are never dollars; collateral is in USDC and is Liquid Terminal's own method, not a figure Hyperliquid publishes.",
      "A closing time is read from the market's description, and the closing counts are cumulative windows. A figure that was not read is an en dash with its reason, never 0, and a real 0 stays 0.",
      withOdds
        ? "Not shown: the daily activity (fills, fees and users), the latest results and the order books. The only prices here are the mids of the outcomes whose odds moved, recorded once an hour."
        : "Not shown: the daily activity (fills, fees and users), the biggest price moves, the latest results, and any price or implied probability, because the service does not read them.",
    ],
  };
}
