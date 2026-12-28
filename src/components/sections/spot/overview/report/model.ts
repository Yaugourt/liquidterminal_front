import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { SPOT_NEW_TOKEN_DAYS, type SpotOverview } from "@/services/spot";
import { changeText, pctText } from "../../../hip3/shared/labels";
import { spanText } from "../../../hip4/settled/labels";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { hypeAmount, pairText, shareText } from "../../shared/labels";
import { auctionPrice } from "../../shared/auction";
import { bridgedState, dayFacts, dayTotal, lastDeploy } from "../model";
import { BRIDGED_WAIT, bridgedReady } from "../../shared/figures";

export type SpotChapterId = "glance" | "days" | "movers" | "tokens" | "quotes" | "bridged" | "launches";
export type SpotChapter = ChapterText<SpotChapterId>;

export interface SpotReportModel {
  title: string;
  deck: string;
  chapters: SpotChapter[];
  method: string[];
}

/** The findings of the Report, written from the answer: a chapter exists only when its block was read and has something to say. */
export function buildSpotReport(data: SpotOverview): SpotReportModel {
  const chapters: SpotChapter[] = [];
  const glance = data.glance.data;
  const days = data.days.data ? dayFacts(data.days.data, 30) : null;
  const floor = data.movers.data?.floors[0];
  const tokens = data.tokens.data;
  const quotes = data.quotes.data;
  const bridged = data.bridged.data;
  const deploys = data.deploys.data;
  const auction = data.auction.data;

  if (glance) {
    const idle = glance.pairs.total - glance.pairs.active;
    const fees = data.fees.data;
    chapters.push({
      id: "glance",
      part: "How much",
      subject: "Spot at a glance",
      title: `Spot pairs traded ${formatUsdFigure(glance.volume24h)} in 24 hours across ${formatCount(glance.pairs.active)} of ${formatCount(glance.pairs.total)} pairs; ${formatCount(idle)} had no trade.`,
      text: [
        glance.hype.share === null ? "" : `HYPE pairs make ${pctText(glance.hype.share)} of the volume.`,
        `${formatCount(glance.tokens.total)} tokens are listed and ${formatCount(glance.tokens.withPair)} have a pair.`,
        fees ? `The spot market paid ${formatUsdFigure(fees.spotUsd)} of fees in about 24 hours${fees.shareOfAllFees === null ? "" : `, ${pctText(fees.shareOfAllFees)} of all the fees of Hyperliquid`}.` : "",
      ]
        .filter(Boolean)
        .join(" "),
    });
  }

  if (days?.last) {
    const whose = days.complete ? "Spot pairs" : `The ${formatCount(data.days.data?.pairsRead ?? 0)} spot pairs held`;
    chapters.push({
      id: "days",
      part: glance ? undefined : "How much",
      subject: "Volume by day",
      title: `${whose} traded ${formatUsdFigure(dayTotal(days.last))} on ${formatUtcDay(days.last.at)}, the last full day${days.weekChange === null ? "." : `; the last 7 days are ${changeText(days.weekChange)} against the 7 before.`}`,
      text: days.complete
        ? `${days.total === null ? "" : `Over the last ${formatCount(days.points.length)} full days the market traded ${formatUsdFigure(days.total)}. `}The day in progress is not counted.`
        : "Some pairs have no daily candle yet, so these figures are not those of the whole market and no total is given.",
    });
  }

  if (floor && floor.counted > 0) {
    const up = floor.gainers[0];
    const down = floor.losers[0];
    const moves = [up ? `${pairText(up)} rose most (${changeText(up.change24h)})` : "", down ? `${pairText(down)} fell most (${changeText(down.change24h)})` : ""].filter(Boolean).join(" and ");
    chapters.push({
      id: "movers",
      part: "What moves",
      subject: "Movers",
      title: `Among the ${formatCount(floor.counted)} pairs with at least ${formatUsdFigure(floor.minVolumeUsd)} of volume, ${moves || "no pair moved"} in 24 hours.`,
      text: `${formatCount(floor.up)} of the pairs counted rose, ${formatCount(floor.down)} fell and ${formatCount(floor.flat)} did not move. A pair with a small volume can move far: the minimum volume is part of the figure.`,
    });
  }

  const top = tokens?.rows[0];
  if (tokens && top) {
    chapters.push({
      id: "tokens",
      part: "Where",
      subject: "Volume by token",
      title: `${top.token.name} carries ${top.share === null ? formatUsdFigure(top.volume24h) : pctText(top.share)} of the spot volume${tokens.share === null ? "." : `; the ${formatCount(tokens.rows.length)} largest tokens make ${pctText(tokens.share)}.`}`,
      text: `All the pairs of a token are summed. A market cap is shown only where it is verified: ${formatCount(tokens.verifiedCaps)} of these ${formatCount(tokens.rows.length)} tokens ${tokens.verifiedCaps === 1 ? "has" : "have"} one, and the note gives the reason for each of the others.`,
    });
  }

  const main = quotes?.rows[0];
  if (quotes && main) {
    const others = quotes.rows.slice(1).reduce((total, row) => total + row.volume24h, 0);
    chapters.push({
      id: "quotes",
      part: tokens ? undefined : "Where",
      subject: "Quote assets",
      title: `${main.share === null ? formatUsdFigure(main.volume24h) : shareText(main.share)} of the volume is quoted in ${main.token.name}; the other quote assets carry ${formatUsdFigure(others)}.`,
      text: "The volume of a pair quoted in another token is converted to dollars at the price of that token against USDC.",
    });
  }

  if (bridged && !bridgedReady(bridged)) {
    chapters.push({
      id: "bridged",
      subject: "Bridged assets",
      title: "The share of the volume on bridged assets is not known yet.",
      text: `${BRIDGED_WAIT.reason}: the bridged ones are counted once enough of them are read.`,
    });
  } else if (bridged && bridgedState(bridged) !== "unread") {
    const floor = bridgedState(bridged) === "floor";
    chapters.push({
      id: "bridged",
      subject: "Bridged assets",
      title: `${floor ? "At least " : ""}${bridged.share === null ? formatUsdFigure(bridged.volume24h) : pctText(bridged.share)} of the volume is on bridged assets, whose declared supply is that of the asset they are meant to follow.`,
      text: `${floor ? "At least " : ""}${formatCount(bridged.tokens)} tokens are deployed by one of ${formatCount(bridged.knownDeployers)} known bridge deployers, and ${formatCount(bridged.activeTokens)} of them traded. This page does not check that a reserve covers them.`,
    });
  }

  const last = deploys ? lastDeploy(deploys.rows) : null;
  const price = auction ? auctionPrice(auction) : null;
  if ((deploys && deploys.rows.length > 0) || auction) {
    const readAt = data.deploys.readAt;
    const newest = last && readAt !== null && last.deployedAt !== null ? `The latest token deployed is ${last.token.name}, ${spanText(readAt - last.deployedAt)} before the read` : "";
    const stands =
      price && price.value !== null
        ? price.state === "sold"
          ? `the slot of the deploy auction was sold for ${hypeAmount(price.value)} HYPE`
          : `the deploy auction stood at ${hypeAmount(price.value)} HYPE${price.state === "floor" ? ", the floor" : ""}`
        : "";
    const title = [newest, stands].filter(Boolean).join("; ") || "The latest deploys and the deploy auction";
    chapters.push({
      id: "launches",
      part: "What flows",
      subject: "Latest deploys and auction",
      title: `${title.charAt(0).toUpperCase()}${title.slice(1)}.`,
      text:
        auction && auction.sales30d !== null && auction.atFloor30d !== null
          ? `The auction made ${formatCount(auction.sales30d)} sales in 30 days, ${formatCount(auction.atFloor30d)} of them at the floor. The latest deploys are the tokens with the highest numbers.`
          : "The latest deploys are the tokens with the highest numbers.",
    });
  }

  const title =
    top && top.share !== null
      ? `${top.token.name} carries ${pctText(top.share)} of Hyperliquid spot volume`
      : glance
        ? `Hyperliquid spot traded ${formatUsdFigure(glance.volume24h)} in 24 hours`
        : "Hyperliquid spot market";

  return {
    title,
    deck: "How much the spot market trades, how its volume moved by day, which pairs moved most, where the volume sits by token and by quote asset, and what the latest deploys and the deploy auction say.",
    chapters,
    method: [
      "The figures are those of the reads the panels of the page carry: the sources below give their times. The page counts the spot pairs of Hyperliquid; the outcome markets and the perpetual markets are not in any count or sum.",
      "The volume of a pair is given in its quote token and converted to dollars at the price of that token against USDC. A day is a complete UTC day, and the volume of a pair on a day is the base volume of its daily candle times its close. A total is given only when every pair is held.",
      `A market cap is a token's, and is shown only when its supply is verified: details read, a real supply limit, not a bridged asset, at least ${SPOT_NEW_TOKEN_DAYS} days old, a price against USDC, a holder list read, no reserve at the system address still counted in the circulating supply, and no holder with more than half of the balances. There is no total market cap of the spot market. A token is identified by its number, not its name.`,
      // The back names Liquid Terminal as a source of the deploys when a row comes from the list of the auction's sales.
      ...(deploys && data.deploys.source.includes("liquidterminal")
        ? ["For a token Hyperliquid gives no details for, what it paid, when and by whom come from the sale of the deploy auction that bears its name, when one sale and one token have it."]
        : []),
      ...(bridged && bridged.withoutDetails > 0
        ? [
            bridged.withoutDetails === 1
              ? "For 1 token Hyperliquid gives no details and no past sale names it beyond doubt. It has no pair, so it does not weigh on the volume of the bridged assets."
              : `For ${formatCount(bridged.withoutDetails)} tokens Hyperliquid gives no details and no past sale names them beyond doubt. None of them has a pair, so none weighs on the volume of the bridged assets.`,
          ]
        : []),
      "A figure that is not read is shown as a dash with its reason, never as 0.",
    ],
  };
}
