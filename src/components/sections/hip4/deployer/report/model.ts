import { formatCount } from "@/lib/formatters/numberFormatting";
import { HIP4_PROTOCOL, type Hip4DeployerPage } from "@/services/hip4";
import { pctText } from "../../../hip3/shared/labels";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { deployerScale, plural } from "../../deployers/labels";
import { collateralText, contractsText } from "../../shared/labels";
import { noPriceReason, pricedCount, sortMarkets } from "../model";

/** The chapters of the Report: what the deployer runs, then who may act for it. */
export type Hip4DeployerChapterId = "markets" | "delegations";

export interface Hip4DeployerReportModel {
  title: string;
  deck: string;
  chapters: Array<ChapterText<Hip4DeployerChapterId>>;
  /** The contents list: each line with the anchor of what backs it. */
  findings: Array<{ id: string; text: string }>;
  method: string[];
}

export const REPORT_ANCHORS = { markets: "report-markets", delegations: "report-delegations", method: "report-method" } as const;

/** Markets the Report lists. */
export const REPORT_MARKETS = 10;

const NO_PRICE_SENTENCE = {
  noTrade: "Liquid Terminal's feed has received no trade on these markets yet, so no price is written.",
  feedOff: "The trades are not read, so no price is written.",
  mixed: "No price of these markets is read, so none is written.",
} as const;

/**
 * The Report of one deployer as text, from the answer the screen holds; null when the figures of the deployer are not
 * read. The sentences say "this deployer": a registry name is third-party data and stays in the heading, and a market's
 * title stays in the tables.
 */
export function buildHip4DeployerReport(page: Hip4DeployerPage): Hip4DeployerReportModel | null {
  const head = page.head.data;
  if (!head) return null;
  const markets = page.markets.data;
  const delegations = page.delegations.data;
  const protocol = head.deployer === HIP4_PROTOCOL;
  const subject = protocol ? "The protocol" : "This deployer";
  const open = head.marketsOpen;
  const chapters: Array<ChapterText<Hip4DeployerChapterId>> = [];
  const findings: Array<{ id: string; text: string }> = [];
  const anchor = open > 0 && markets ? REPORT_ANCHORS.markets : REPORT_ANCHORS.method;

  const title =
    open === 0
      ? `${subject} has no open market at the read.`
      : head.contracts24h === null
        ? `${subject} runs ${plural(open, "open market", "open markets")}.`
        : `${subject} runs ${plural(open, "open market", "open markets")} with ${contractsText(head.contracts24h)} contracts traded in 24 hours.`;
  const deck = protocol
    ? "What the protocol runs: its own open markets, what they trade, when they close and the scale they write."
    : open === 0
      ? "Its place in the registry: no open market at the read, and the addresses that may act for it."
      : "What this deployer runs and how: its open markets and what they trade, the addresses that may act for it and the scale it writes.";

  findings.push({
    id: anchor,
    text:
      open === 0
        ? `${subject} has no open market: it trades nothing and locks no collateral.`
        : `${subject} runs ${plural(open, "open market", "open markets")} (${plural(head.questions, "question", "questions")}, ${plural(head.isolated, "isolated outcome", "isolated outcomes")}) with ${plural(head.outcomesOpen, "open outcome", "open outcomes")}.`,
  });
  if (open > 0 && head.contracts24h !== null) {
    const share = head.shareOfContracts === null ? "" : `, ${pctText(head.shareOfContracts)} of the section's,`;
    const locked = head.collateralUsdc === null ? "" : ` and lock ${collateralText(head.collateralUsdc)} of collateral`;
    findings.push({ id: anchor, text: `Its markets traded ${contractsText(head.contracts24h)} contracts in 24 hours${share}${locked}.` });
  }

  const addresses = delegations?.addresses.length ?? 0;
  const delegationsAnchor = addresses > 0 ? REPORT_ANCHORS.delegations : REPORT_ANCHORS.method;
  if (protocol) findings.push({ id: REPORT_ANCHORS.method, text: "It is not an entry of the registry: it has no address and no delegation." });
  else if (head.delegates !== null && head.delegatesAll !== null) {
    const n = head.delegates;
    const every = head.delegatesAll;
    findings.push({
      id: delegationsAnchor,
      text:
        n === 0
          ? "No address holds a permission for it."
          : n === 1
            ? `1 address holds a permission for it, and it holds ${every === 1 ? "every permission" : "only some of them"}.`
            : every === n
              ? `${formatCount(n)} addresses hold a permission for it, every one of them every permission.`
              : `${formatCount(n)} addresses hold a permission for it; ${formatCount(every)} of them ${every === 1 ? "holds" : "hold"} every permission.`,
    });
  }

  const scale = deployerScale(head.feeScale, open);
  if (scale) {
    const absent = head.feeScale?.absent ?? 0;
    findings.push({
      id: anchor,
      text: head.feeScale?.min === null ? "No fee scale is written on its open markets." : `The fee scale of its open outcomes is ${scale.main}${absent > 0 ? `; ${formatCount(absent)} of them ${absent === 1 ? "writes" : "write"} none` : ""}.`,
    });
  }
  findings.push({ id: REPORT_ANCHORS.method, text: "Fees earned are not shown: they are not kept per deployer and per day yet." });

  if (open > 0 && markets && markets.rows.length > 0) {
    const listed = sortMarkets(markets.rows, "contracts").slice(0, REPORT_MARKETS);
    const complete = markets.rows.length === markets.total;
    const top = complete && head.contracts24h !== null && head.contracts24h > 0 ? listed.reduce((sum, row) => sum + (row.contracts24h ?? 0), 0) / head.contracts24h : null;
    const heading =
      markets.total <= REPORT_MARKETS
        ? markets.total === 1
          ? "It runs one open market."
          : `Its ${formatCount(markets.total)} open markets.`
        : top !== null
          ? `Ten of its ${formatCount(markets.total)} open markets hold ${pctText(top)} of its contracts.`
          : `Ten of its ${formatCount(markets.total)} open markets.`;
    const price =
      pricedCount(listed) > 0
        ? "The last price is what the last trade our feed received paid, between 0 and 1, with its age at the read; it is not a probability."
        : NO_PRICE_SENTENCE[noPriceReason(listed)];
    chapters.push({
      id: "markets",
      part: "What it runs",
      subject: "Markets",
      title: heading,
      text: `A market is a question or an isolated outcome, its title written as Hyperliquid's data gives it. ${price}`,
    });
  }

  if (delegations && addresses > 0) {
    chapters.push({
      id: "delegations",
      part: "Who may act",
      subject: "Delegations",
      title: addresses === 1 ? "One address may act for it." : `${formatCount(addresses)} addresses may act for it.`,
      text: "A permission is what a deployer lets an address do for it: register markets or settle them. An address is an address, not a person.",
    });
  }

  const method = [
    "A market is a question, with its outcomes, or an isolated outcome. A volume is in contracts, one share of an outcome, never in dollars.",
    "Collateral is in USDC and is Liquid Terminal's own method: Hyperliquid does not publish it.",
    "A closing time is read from the market's description. A market past it that Hyperliquid still lists is awaiting settlement.",
    "The fee scale is the one written on each outcome; no amount of money is worked out from it.",
    "The results the deployer's markets have held are not shown: they are not followed yet. Fees earned are not shown either: they are not kept per deployer and per day yet.",
  ];

  return { title, deck, chapters, findings, method };
}
