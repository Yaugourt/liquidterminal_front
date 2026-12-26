import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotTokenPage, SpotTokenPair } from "@/services/spot";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { amountText, capReason, dayText, isUsdc, moveText, priceText, shareText, volumeText } from "../../shared/labels";
import { holderShare, roleOf } from "../model";
import { originAge } from "../origin";
import { gapReason, gapText, perpStatus } from "../perp";

/** The words of the Report of one token, from the answers the screen reads. Every figure is one a panel shows. */

export type SpotTokenChapterId = "facts" | "pairs" | "holders" | "perp" | "origin" | "quoteOf";

export interface HolderFacts {
  holders: number;
  total: number;
  /** The largest holder's balance. */
  largest: number;
  largestIsSystem: boolean;
  shown: number;
}

export interface SpotTokenReportText {
  title: string;
  deck: string;
  chapters: Array<ChapterText<SpotTokenChapterId>>;
  method: string[];
}

const count = (n: number, one: string, many = `${one}s`) => `${formatCount(n)} ${n === 1 ? one : many}`;

function headline(page: SpotTokenPage, pair: SpotTokenPair | null): { title: string; deck: string } {
  const head = page.head.data;
  const name = head?.token.name ?? pair?.base.name ?? "This token";
  const role = roleOf(page);
  if (role === "quote" && head) {
    const quoted = page.quoteOf.data;
    return {
      title: `${name} is the quote of ${count(head.quotePairs, "spot pair")} and the base of none`,
      deck: quoted ? `${formatUsdFigure(quoted.volume24h)} traded over 24 hours in the pairs quoted in it.` : "It has no price, volume or chart of its own.",
    };
  }
  if (role === "none") return { title: `${name} trades in no spot pair`, deck: "It has no price, volume, chart or order book." };
  const price = pair && pair.price !== null ? `${name} trades at ${priceText(pair.price)} ${pair.quote.name}` : `${name} has no price`;
  const cap = head?.marketCap.usd ?? null;
  const title = head ? `${price} and ${cap === null ? "has no market cap figure" : `has a market cap of ${formatUsdFigure(cap)}`}` : price;
  const volume = head && head.volume24h !== null ? `${volumeText(head.volume24h)} traded over 24 hours in ${count(head.basePairs, "pair")} with it as base.` : "";
  const why = head ? capReason(head.marketCap) : null;
  return { title, deck: [volume, why ? `No market cap: ${why.long}.` : ""].filter(Boolean).join(" ") };
}

export function buildSpotTokenReport(page: SpotTokenPage, pair: SpotTokenPair | null, holders: HolderFacts | null): SpotTokenReportText {
  const head = page.head.data;
  const name = head?.token.name ?? pair?.base.name ?? "the token";
  const chapters: Array<ChapterText<SpotTokenChapterId>> = [];

  const supply = page.supply.data;
  if (head || supply) {
    const circulating = supply?.circulating ?? null;
    chapters.push({
      id: "facts",
      subject: "Token facts",
      title: circulating === null ? `The circulating supply of ${name} is not given` : `${amountText(circulating)} ${name} circulate`,
      text:
        supply?.maxSupplyNotSet === true
          ? "The details of the token set no maximum supply."
          : supply?.max != null
            ? `The details of the token set a maximum of ${amountText(supply.max)}.`
            : "The figures of the supply are those of the market reading and of the token's details.",
    });
  }

  const pairs = page.pairs.data?.rows ?? [];
  const main = pairs[0];
  if (pairs.length > 0 && main) {
    const thin = pairs.filter((row) => row.thin === true).length;
    chapters.push({
      id: "pairs",
      subject: "Pairs",
      title: main.shareOfToken === null ? `${name} is the base of ${count(pairs.length, "pair")}` : `${main.name} carries ${shareText(main.shareOfToken)} of the volume of ${name}`,
      text: `${name} is the base of ${count(pairs.length, "pair")}${thin > 0 ? `, ${formatCount(thin)} of them thin` : ""}. Volumes are in dollars; a price is in the quote token of its pair.${
        main.change24h !== null ? ` ${main.name} moved ${moveText(main.change24h)} in 24 hours, mark against mark.` : ""
      }`,
    });
  }

  if (holders && holders.total > 0) {
    const share = holderShare(holders.largest, holders.total);
    chapters.push({
      id: "holders",
      subject: "Holders",
      title: holders.largestIsSystem ? `The system address holds ${share} of the balances of ${name}` : `The largest holder of ${name} has ${share} of the balances held`,
      text: `${count(holders.holders, "address", "addresses")} hold ${amountText(holders.total)} ${name}, staked included. The table gives the first ${formatCount(holders.shown)}. A share is of the balances held.`,
    });
  }

  const perpBlock = page.perp.data;
  if (perpBlock && perpBlock.perp && roleOf(page) === "base") {
    const perp = perpBlock.perp;
    const reason = perp.gap === null ? gapReason(perp, perpBlock.maxGap) : null;
    chapters.push({
      id: "perp",
      subject: "Spot and perpetual",
      title: perp.gap === null ? `No difference is given between spot ${name} and the ${perp.coin} perpetual` : `Spot ${name} is ${gapText(perp.gap)} from the ${perp.coin} perpetual`,
      text: `The perpetual is matched ${perp.match === "unit" ? "as the asset this Unit token mirrors" : "by its name"}. ${perpStatus(perp)}.${reason ? ` ${reason.long}.` : " The difference is that of the two mid prices."}`,
    });
  }

  const origin = page.origin.data;
  if (origin) {
    const age = originAge(origin, page.asOf);
    const sale = origin.from === "sale";
    chapters.push({
      id: "origin",
      subject: "Origin",
      title: origin.deployedAt === null ? `No date of deploy is given for ${name}` : `${name} was ${sale ? "sold as a deploy slot" : "deployed"} on ${dayText(origin.deployedAt)}`,
      text: `${age ? `${age[0].toUpperCase()}${age.slice(1)}. ` : ""}${sale ? "The deployer and the date are read in the past sale of its deploy slot." : "The deployer and the date are those of the token's details."}`,
    });
  }

  const quoted = page.quoteOf.data;
  if (quoted && quoted.pairs > 0) {
    chapters.push({
      id: "quoteOf",
      subject: "Quoted pairs",
      title: `${count(quoted.pairs, "spot pair")} ${quoted.pairs === 1 ? "is" : "are"} quoted in ${name}`,
      text: `${formatCount(quoted.traded)} of them traded over 24 hours, ${formatUsdFigure(quoted.volume24h)} in all. The table gives those with the most volume.`,
    });
  }

  const method = [
    pair
      ? `The price of a pair is the mid of its book in the market reading; its change over 24 hours compares mark prices. Spread, depth and cost are read from the order books every few minutes. ${isUsdc(pair.quote) ? "" : "A dollar figure converts the quote token at its own price."}`.trim()
      : "A token has a price, a volume and a book only as the base of a pair.",
    "A market cap is given only when the supply can be checked: a supply limit, no bridge, not a new token, a price against USDC, and a holder list in which no reserve is counted as circulating and no holder has more than half of the balances. No fully diluted value is given.",
    ...(holders ? ["The holders are a snapshot of the balances, spot and staked together, renewed every few minutes."] : []),
    ...(perpBlock?.perp ? ["A difference between spot and perpetual is given only under its limit: two assets can carry one name."] : []),
  ];

  return { ...headline(page, pair), chapters, method };
}
