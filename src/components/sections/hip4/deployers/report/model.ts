import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Deployers } from "@/services/hip4";
import { pctText } from "../../../hip3/shared/labels";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { collateralText, contractsText } from "../../shared/labels";
import { plural } from "../labels";
import { delegationLines, largestDeployer, linesThatDiffer, shareOf } from "../model";

/** The chapters of the Report: the table of the deployers, then who may act for them. */
export type Hip4DeployersChapterId = "deployers" | "delegations";

export interface Hip4DeployersReportModel {
  title: string;
  deck: string;
  chapters: Array<ChapterText<Hip4DeployersChapterId>>;
  /** The contents list: each line with the anchor of what backs it. */
  findings: Array<{ id: string; text: string }>;
  method: string[];
}

export const REPORT_ANCHORS = { deployers: "report-deployers", delegations: "report-delegations", method: "report-method" } as const;

/**
 * The Report of the HIP-4 Deployers tab as text, from the answer the screen holds. A block that was not read leaves its
 * chapter and its findings unwritten. No deployer is named in a sentence: a registry name is third-party data and stays
 * in the tables, so the Report ranks by a measure and judges nobody.
 */
export function buildHip4DeployersReport(data: Hip4Deployers): Hip4DeployersReportModel {
  const chapters: Array<ChapterText<Hip4DeployersChapterId>> = [];
  const findings: Array<{ id: string; text: string }> = [];
  const g = data.glance.data;
  const rows = data.table.data?.rows ?? [];
  const shares = data.shares.data;
  const delegations = data.delegations.data;

  const largest = largestDeployer(rows, "contracts");
  const contractShare = largest && shares ? shareOf(shares.contracts24h, largest.row.deployer) : null;
  const collateralShare = largest && shares ? shareOf(shares.collateralUsdc, largest.row.deployer) : null;

  if (g && data.table.data) {
    const { entries, withOpenMarkets } = g.registry;
    const { total, byDeployers, byProtocol } = g.marketsOpen;
    const run =
      total === 0
        ? "no market is open"
        : byProtocol > 0
          ? `${formatCount(byDeployers)} of the ${formatCount(total)} open markets are run by a deployer and ${formatCount(byProtocol)} by the protocol, which is not an entry of the registry`
          : `the ${plural(total, "open market is", "open markets are")} run by a deployer`;
    const title = `${plural(entries, "deployer is", "deployers are")} in the registry and ${formatCount(withOpenMarkets)} of them ${withOpenMarkets === 1 ? "has" : "have"} open markets; ${run}.`;
    chapters.push({
      id: "deployers",
      part: "The deployers",
      subject: "Deployers",
      title,
      text: "The registry is the list Hyperliquid keeps of the accounts that may deploy outcome markets. Each row is one of its entries, plus Protocol, marked with an asterisk because it is not one. A deployer is written by the name the registry gives it and nothing else.",
    });
    findings.push({ id: REPORT_ANCHORS.deployers, text: title });

    if (contractShare !== null && g.contracts24h !== null) {
      const collateral = g.collateralUsdc.value !== null && collateralShare !== null ? ` and ${pctText(collateralShare)} of the ${collateralText(g.collateralUsdc.value)} of collateral locked` : "";
      findings.push({ id: REPORT_ANCHORS.deployers, text: `The deployer with the most contracts holds ${pctText(contractShare)} of the ${contractsText(g.contracts24h)} contracts traded in 24 hours${collateral}.` });
    }
  }

  if (delegations && delegations.rows.length > 0) {
    const lines = delegationLines(delegations);
    const differ = linesThatDiffer(lines).length;
    const counts = g?.delegatedAddresses ?? null;
    const rights =
      differ === 0 ? "every address of a deployer holds the same rights" : `for ${formatCount(differ)} of the ${formatCount(lines.length)} deployers, the rights are not the same on every address`;
    const title = counts
      ? `${plural(counts.distinct, "distinct address holds", "distinct addresses hold")} a permission for a deployer; ${counts.equalToADeployerAddress === 0 ? "none is" : `${formatCount(counts.equalToADeployerAddress)} ${counts.equalToADeployerAddress === 1 ? "is" : "are"}`} the address of a deployer; ${rights}.`
      : `${rights.charAt(0).toUpperCase()}${rights.slice(1)}.`;
    chapters.push({
      id: "delegations",
      part: "Who may act for them",
      subject: "Delegations",
      title,
      text: "A deployer may allow addresses to act for it, each with some or all of the permissions of the chain. “Every permission” is written only when every delegated address holds every one; otherwise the lines under the table say where the rights differ.",
    });
    findings.push({ id: REPORT_ANCHORS.delegations, text: title });
  }

  if (findings.length > 0) findings.push({ id: REPORT_ANCHORS.method, text: "The fees earned by deployers are not shown: they are not kept per deployer and per day yet." });

  const title = !g
    ? "Who deploys the HIP-4 outcome markets"
    : contractShare !== null
      ? `${plural(g.registry.entries, "deployer is", "deployers are")} in the registry; the one with the most contracts holds ${pctText(contractShare)} of the contracts traded in 24 hours`
      : `${plural(g.registry.entries, "deployer is", "deployers are")} in the registry; ${formatCount(g.registry.withOpenMarkets)} of them ${g.registry.withOpenMarkets === 1 ? "has" : "have"} open markets`;

  return {
    title,
    deck: "Who deploys outcome markets: the registry, how much of the section each deployer holds, the addresses that may act for it, and the fee scales its markets write.",
    chapters,
    findings,
    method: [
      "Everything on this page comes from Hyperliquid: the registry of deployers, the list of the outcome markets, and the 24 hour volume and tokens in circulation of each outcome.",
      "A market is a question or an isolated outcome. A contract is one share of an outcome, never a dollar; collateral is in USDC, by Liquid Terminal's own method. Neither is added to the other. A share of the section is a deployer's part of the sum over every open market.",
      "A deployer is an address and the name the registry gives it: the page adds no identity, no brand and no judgement. Protocol stands for the markets with no deployer in the registry. A fee scale is read on each outcome of an open market.",
      "Not shown: the fees earned by deployers, the amount of money a fee scale turns into, and the results each deployer's markets have held.",
    ],
  };
}
