import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotTokensAnswer } from "@/services/spot";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { BRIDGED_WAIT, bridgedReady } from "../../shared/figures";
import { BASIS_LABEL, shareText } from "../../shared/labels";
import { bridgedList, holderRange } from "../bridged";
import { volumeSpread } from "../charts-model";
import { shareWithoutCap, verifiedCaps } from "../model";

export type SpotTokensChapterId = "glance" | "basis" | "largest" | "spread" | "bridged" | "deployers";
export type SpotTokensChapter = ChapterText<SpotTokensChapterId>;

/** The rows of the Report's table of tokens. */
export const REPORT_TOKENS = 10;

export interface SpotTokensReportModel {
  title: string;
  deck: string;
  chapters: SpotTokensChapter[];
  method: string[];
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** The findings of the Report, written from the answer: a chapter exists only when its block was read and has something to say. */
export function buildSpotTokensReport(data: SpotTokensAnswer): SpotTokensReportModel {
  const chapters: SpotTokensChapter[] = [];
  const glance = data.glance.data;
  const basis = data.basis.data;
  const bridged = data.bridged.data;
  const deployers = data.deployers.data;
  const rows = data.tokens.data?.rows ?? [];
  const without = basis ? shareWithoutCap(basis) : null;
  const ready = bridgedReady(bridged);

  if (glance) {
    const unread = glance.deployers?.unread ?? 0;
    chapters.push({
      id: "glance",
      part: "What is listed",
      subject: "Spot tokens at a glance",
      title: `Hyperliquid spot lists ${formatCount(glance.tokens.total)} tokens; ${formatCount(glance.tokens.withPair)} are in a pair and ${formatCount(glance.base.traded)} traded in 24 hours.`,
      text: [
        glance.deployers
          ? `${unread > 0 ? "At least " : ""}${formatCount(glance.deployers.addresses)} addresses deployed ${formatCount(glance.deployers.tokens)} of them; ${formatCount(glance.deployers.oneToken)} of those addresses deployed one token.`
          : "",
        ready && glance.bridged ? `${unread > 0 ? "At least " : ""}${formatCount(glance.bridged.tokens)} are bridged assets.` : "",
      ]
        .filter(Boolean)
        .join(" "),
    });
  }

  if (basis && without) {
    const verified = verifiedCaps(basis);
    const base = basis.rows.reduce((sum, row) => sum + row.tokens, 0);
    const largest = basis.rows.filter((row) => row.basis !== "verified").reduce<(typeof basis.rows)[number] | null>((best, row) => (best === null || row.volume24h > best.volume24h ? row : best), null);
    chapters.push({
      id: "basis",
      part: "What a market cap stands on",
      subject: "Supply basis",
      title: `${shareText(without.share)} of the spot volume is on tokens without a verified market cap.`,
      text: [
        `${formatCount(verified)} of ${formatCount(base)} base tokens ${plural(verified, "has", "have")} one.`,
        largest && largest.volume24h > 0 && largest.share !== null ? `The largest share without one is under "${BASIS_LABEL[largest.basis]}": ${shareText(largest.share)}.` : "",
      ]
        .filter(Boolean)
        .join(" "),
    });
  }

  const first = rows.find((row) => row.volume24h !== null && row.volume24h > 0);
  if (first && first.volume24h !== null) {
    chapters.push({
      id: "largest",
      part: "Which tokens trade",
      subject: "Most traded tokens",
      title: `${first.name} traded ${formatUsdFigure(first.volume24h)} in 24 hours, the most of any spot token.`,
      text: "The table gives the most traded tokens; the page lists every token.",
    });
  }

  const spread = volumeSpread(rows);
  if (spread) {
    chapters.push({
      id: "spread",
      subject: "How many tokens trade",
      title: `${formatCount(spread.traded)} of ${formatCount(spread.tokens)} base tokens traded in 24 hours; ${formatCount(spread.half)} of them ${plural(spread.half, "makes", "make")} half of the volume.`,
      text: `The ten with the most volume make ${shareText(spread.tenShare)} of it. A base token is the first token of a pair.`,
    });
  }

  if (bridged && !ready) {
    chapters.push({
      id: "bridged",
      part: "Who holds the bridged assets",
      subject: "Bridged assets",
      title: "The share of the volume on bridged assets is not known yet.",
      text: `${BRIDGED_WAIT.reason}: the bridged ones are counted once enough of them are read.`,
    });
  } else if (bridged && bridged.deployers.length > 0 && bridged.share !== null) {
    const list = bridgedList(data);
    chapters.push({
      id: "bridged",
      part: "Who holds the bridged assets",
      subject: "Bridged assets",
      title: `Bridged assets carry ${shareText(bridged.share)} of the spot volume, ${formatUsdFigure(bridged.volume24h)} in 24 hours.`,
      text: [
        list.length > 0 ? `${formatCount(list.length)} bridged ${plural(list.length, "token is", "tokens are")} listed.` : "",
        bridged.holderShare ? `On the ${formatCount(bridged.holderShare.lists)} holder ${plural(bridged.holderShare.lists, "list", "lists")} read, the largest holder has ${holderRange(bridged.holderShare)} of the balances held.` : "",
        "The page gives no market cap for them: the supply they declare is that of the asset they are meant to follow. It does not check that a reserve covers them.",
      ]
        .filter(Boolean)
        .join(" "),
    });
  }

  if (deployers && deployers.rows.length > 0 && !ready) {
    chapters.push({
      id: "deployers",
      part: "Who deploys",
      subject: "Deployers",
      title: "The shares of the deployers are not known yet.",
      text: `${BRIDGED_WAIT.reason}: the table gives the addresses read so far.`,
    });
  } else if (deployers && deployers.rows.length > 0 && deployers.topShare !== null) {
    const top = deployers.rows[0];
    chapters.push({
      id: "deployers",
      part: "Who deploys",
      subject: "Deployers",
      title: `${formatCount(deployers.rows.length)} addresses deployed ${shareText(deployers.topShare)} of the tokens that have a known deployer.`,
      text: `The first of them${top.name ? `, ${top.name},` : ""} deployed ${formatCount(top.tokens)} tokens.`,
    });
  }

  return {
    title: without ? `${shareText(without.share)} of spot volume is on tokens without a verified market cap` : glance ? `Hyperliquid spot lists ${formatCount(glance.tokens.total)} tokens` : "Hyperliquid spot tokens",
    deck: "Which tokens are listed, what their market cap stands on, which ones trade, who holds the bridged assets and who deploys.",
    chapters,
    method: [
      "The figures are those of the reads the panels of the page carry: the sources below give their times. A token is identified by its number: two tokens may have one name. A base token is the first token of at least one pair; only base tokens have a price, a volume, a supply and a supply basis.",
      "The volume of a token is that of all the pairs it is the base of, in dollars, over 24 hours. The price is the mid price of its USDC pair. The market cap is the circulating supply times that price.",
      ...(basis
        ? [
            `A market cap is given only when a list of the holders was read and none of these holds: the token has no supply limit, is bridged, is under ${formatCount(basis.rules.newTokenDays)} days old, has no price against USDC, has a system reserve counted in its supply, or one holder has more than ${formatCount(basis.rules.oneHolderShare * 100)}% of the balances held. Holder lists are read from $${formatCount(basis.rules.holderListMinVolumeUsd)} of 24 hour volume.`,
          ]
        : []),
      "A token deployed by the deployer of a known bridge is a bridged asset. A figure that is not read is shown as a dash with its reason, never as 0.",
    ],
  };
}
