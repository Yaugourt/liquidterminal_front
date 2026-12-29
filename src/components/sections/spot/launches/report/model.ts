import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotLaunches, SpotSale } from "@/services/spot";
import { spanText } from "../../../hip4/settled/labels";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { auctionPrice, slotHours } from "../../shared/auction";
import { dayText, hypeAmount, shareText } from "../../shared/labels";
import { saleName } from "../cells";
import { agoText, CAUSE_TEXT, emptiestMonth, endedSlots, holdsRule, minuteText, monthText, offRuleSales, paidText, stampText, windowSales } from "../model";
import { bandRows } from "../panels/BandsPanel";
import { priceRows, priceSentence, untiedText } from "../panels/PriceOutcomePanel";
import { refusedDays } from "../panels/RefusedPanel";

export type LaunchChapterId = "auction" | "slots" | "months" | "bands" | "usdc" | "outcomes" | "price" | "unpaired" | "refused" | "latest" | "offrule";
export type LaunchChapter = ChapterText<LaunchChapterId>;

/** The rows of the Report's table of the latest sales. */
export const REPORT_SALES = 8;

export interface LaunchesReportModel {
  title: string;
  deck: string;
  chapters: LaunchChapter[];
  method: string[];
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);
const total = <T>(list: readonly T[], of: (item: T) => number) => list.reduce((sum, item) => sum + of(item), 0);

/** The latest sale paid in HYPE, the sales being given latest first. */
const latestHype = (rows: readonly SpotSale[]) => rows.find((row) => row.currency === "HYPE") ?? null;

/** The strongest finding: where the auction stands, else what the last 30 days sold. */
function headline(data: SpotLaunches): string {
  const a = data.auction.data;
  const readAt = data.auction.readAt;
  const price = a ? auctionPrice(a) : null;
  if (a && price && price.value !== null) {
    if (price.state === "sold") return `The open slot of the deploy auction was sold for ${hypeAmount(price.value)} HYPE`;
    const since = a.lastSale && readAt !== null ? `, and no token had been sold for ${agoText(readAt, a.lastSale.at)}` : "";
    return `The deploy auction stood at ${hypeAmount(price.value)} HYPE${since}`;
  }
  const month = data.paid.data?.windows.find((window) => window.window === "30d");
  if (month) return `${formatCount(month.sales)} ${plural(month.sales, "token was", "tokens were")} sold at the spot deploy auction in 30 days`;
  return "Token launches on Hyperliquid spot";
}

/** The findings of the Report, written from the answer: a chapter exists only when its block was read and has something to say. */
export function buildSpotLaunchesReport(data: SpotLaunches): LaunchesReportModel {
  const chapters: LaunchChapter[] = [];
  const auction = data.auction.data;
  const slots = data.slots.data;
  const months = data.months.data?.hype;
  const bands = data.bands.data;
  const outcomes = data.outcomes.data;
  const unpaired = data.unpaired.data;
  const refused = data.refused.data;
  const sales = data.sales.data;
  const paid = data.paid.data;
  const rule = auction ? holdsRule(auction) : true;
  const floor = auction?.floorHype ?? slots?.floorHype ?? paid?.floorHype ?? null;

  if (auction) {
    const price = auctionPrice(auction);
    const readAt = data.auction.readAt;
    const ends = readAt === null || readAt >= auction.endAt ? "" : ` and ends ${spanText(auction.endAt - readAt)} after the read`;
    const stands =
      price.value === null
        ? "The price of the open slot is not read"
        : price.state === "sold"
          ? `The open slot is sold for ${hypeAmount(price.value)} HYPE${auction.slotSale ? ` (${saleName(auction.slotSale.token, auction.slotSale.tokenReason)})` : ""}`
          : `The open slot asked ${hypeAmount(price.value)} HYPE at the read`;
    const next = rule ? `; the next slot is expected to start at ${hypeAmount(auction.next.startHype)} HYPE` : "";
    chapters.push({
      id: "auction",
      part: "The auction",
      subject: "Deploy auction",
      title: `${stands}${ends}${next}.`,
      text: rule
        ? `The price falls in a straight line from the start price to the floor of ${hypeAmount(auction.floorHype)} HYPE over a slot of ${slotHours(auction.endAt - auction.startAt)} hours. ${
            auction.startHype > auction.floorHype ? "The open slot started above the floor." : "The open slot started at the floor, so its price does not move."
          } The next slot starts at twice the price of the sale when this one sold, else at the floor.`
        : "The open slot does not last what the rule of the slots speaks of, so the rule is not applied.",
    });
  }

  if (slots) {
    const { ended, sold } = endedSlots(slots.rows);
    const dry = slots.slotsWithoutSale;
    chapters.push({
      id: "slots",
      part: "The auction",
      subject: "The latest slots",
      title: `${formatCount(sold)} of the last ${formatCount(ended)} slots that ended were sold${dry === 0 ? "" : dry === 1 ? "; the open one has had no sale" : `; the ${formatCount(dry)} latest, the open one included, have had no sale`}.`,
      text: `${slots.medianSoldAfterMs === null ? "" : `The median sale in HYPE came ${spanText(slots.medianSoldAfterMs)} into its slot. `}Start prices and the time to each sale are computed by the rule from the list of sales, not read.`,
    });
  }

  if (months && months.length > 0) {
    const ended = total(months, (month) => month.ended);
    const none = total(months, (month) => month.noSale);
    const emptiest = emptiestMonth(months);
    chapters.push({
      id: "months",
      part: "The sales",
      subject: "Sales per month",
      title: `Since ${monthText(months[0].month)}, ${formatCount(none)} of the ${formatCount(ended)} slots that ended had no sale.`,
      text: `Each slot that ended is counted in the month it started.${emptiest ? ` The emptiest month is ${monthText(emptiest.month)}: ${formatCount(emptiest.noSale)} of ${formatCount(emptiest.ended)} slots with no sale.` : ""}`,
    });
  }

  const lowest = bands ? bandRows(bands.hype.bands, "HYPE")[0] : undefined;
  if (bands && bands.hype.sales > 0 && lowest) {
    const highest = paid?.windows.find((window) => window.window === "hype")?.highest ?? null;
    chapters.push({
      id: "bands",
      part: "The sales",
      subject: "Price paid in HYPE",
      title: `${formatCount(lowest.band.sales)} of the ${formatCount(bands.hype.sales)} sales paid in HYPE (${shareText(lowest.band.sales / bands.hype.sales)}) were at the floor.`,
      text: highest ? `The highest price paid in HYPE is ${hypeAmount(highest.paid)} HYPE, on ${dayText(highest.at)}.` : "The sales by price band.",
    });
  }

  if (bands && bands.usdc.sales > 0) {
    const highest = paid?.windows.find((window) => window.window === "usdc")?.highest ?? null;
    chapters.push({
      id: "usdc",
      part: "The sales",
      subject: "Price paid in USDC",
      title: `${formatCount(bands.usdc.sales)} sales were paid in USDC, before the auction took HYPE.`,
      text: `${highest ? `The highest was ${paidText(highest.paid, "USDC")}, on ${dayText(highest.at)}. ` : ""}These amounts are never added to the HYPE paid since, nor converted.`,
    });
  }

  const month = outcomes?.windows.find((window) => window.window === "30d");
  if (outcomes && month) {
    const got = month.trading + month.noTrade;
    chapters.push({
      id: "outcomes",
      part: "What became of the tokens",
      subject: "After the sale",
      title:
        month.tokens > 0
          ? `Of the ${formatCount(month.tokens)} tokens sold in 30 days, ${formatCount(got)} ${plural(got, "has", "have")} a pair and ${formatCount(month.noPair)} ${plural(month.noPair, "has", "have")} none.`
          : "No token was sold in the last 30 days.",
      text: "A token has a pair when Hyperliquid lists it on one; it trades when its pairs had volume in the 24 hours before the read.",
    });
  }

  const hypeByPrice = priceRows(data, "HYPE");
  const byPrice = priceSentence(hypeByPrice, "HYPE");
  if (byPrice) {
    const untied = untiedText(hypeByPrice, "HYPE");
    chapters.push({
      id: "price",
      part: "What became of the tokens",
      subject: "Trading by price paid",
      title: byPrice,
      text: `A token trades when one of its pairs had volume in the 24 hours before the read. This counts what happened and does not show that the price paid is why: a band holds sales of different dates, and no correction is made for the age of a token.${untied ? ` ${untied}.` : ""}`,
    });
  }

  if (unpaired) {
    const longest = unpaired.rows.find((row) => row.soldAt === unpaired.oldestWithoutPairAt);
    chapters.push({
      id: "unpaired",
      part: "What became of the tokens",
      subject: "Sold, no pair yet",
      // The count is the chapter before's: this one says who has waited.
      title:
        longest && data.unpaired.readAt !== null
          ? `${longest.token.name} has waited the longest for a pair: it was sold ${agoText(data.unpaired.readAt, longest.soldAt)} before the read.`
          : unpaired.withoutPair > 0
            ? `${formatCount(unpaired.withoutPair)} of the ${formatCount(unpaired.sold)} tokens sold in the last 30 days ${plural(unpaired.withoutPair, "has", "have")} no pair.`
            : unpaired.rows.length > 0
              ? "Every token sold in the last 30 days has a pair."
              : "No token was sold in the last 30 days.",
      text: "Sold means bought at the auction: nothing in the data says a deploy is still going on.",
    });
  }

  if (refused && refused.from !== null) {
    const days = refusedDays(refused);
    const first = refused.causes[0];
    chapters.push({
      id: "refused",
      part: "What became of the tokens",
      subject: "Refused purchases",
      title:
        refused.attempts > 0
          ? `${formatCount(refused.refused)} of ${formatCount(refused.attempts)} attempts to buy a slot were refused, ${days}${first ? `, most often: ${CAUSE_TEXT[first.cause].name.toLowerCase()}` : ""}.`
          : `No purchase of a slot is among the latest deploy actions, ${days}.`,
      text: `These are the purchases among the ${formatCount(refused.actions)} latest deploy actions, not a count of 30 days.`,
    });
  }

  if (sales) {
    const latest = latestHype(sales.rows);
    if (latest) {
      chapters.push({
        id: "latest",
        part: "The list",
        subject: "Latest sales",
        title: `The latest sale paid ${paidText(latest.paid, latest.currency)} on ${minuteText(latest.at)} UTC${latest.token ? `, for ${latest.token.name}` : ""}.`,
        text: "The latest sales, the newest first. The full list is on the page.",
      });
    }
    const off = offRuleSales(sales.rows);
    if (off.length > 0) {
      chapters.push({
        id: "offrule",
        part: "The list",
        subject: "Off the rule",
        title: `${formatCount(off.length)} ${plural(off.length, "sale paid a price that does", "sales paid a price that does")} not fit the rule of the slots.`,
        text: "They are marked as they are; no reason is given.",
      });
    }
  }

  const splitAt = sales?.splitAt ?? null;
  return {
    title: headline(data),
    deck: "What it costs to list a token on Hyperliquid spot now and when, how the price fell in the past slots and what the sales paid, and what became of the tokens that were listed.",
    chapters,
    method: [
      `The figures are those of the reads the panels of the page carry: the sources below give their times. The price of the open slot is the price at the time of its read${data.auction.readAt === null ? "" : `, ${stampText(data.auction.readAt)}`}.`,
      ...(rule && floor !== null
        ? [
            `A slot of the deploy auction lasts 31 hours and is sold at most once. Its price falls in a straight line from the start price to ${hypeAmount(floor)} HYPE, and the start price is twice the price of the previous slot when that one sold, else ${hypeAmount(floor)} HYPE. The page applies this rule to the list of past sales: past start prices and times to sale are computed, and the next start is expected, not announced. A sale more than 2% and more than 1 HYPE away from what the rule gives at its instant is off the rule.`,
          ]
        : []),
      `Deployments were paid in USDC${splitAt === null ? " at first" : ` until ${dayText(splitAt)}`} and are paid in HYPE since: the two are never added nor converted. A sale with no listed token stays in the history, the slots and the totals, and is not counted among the tokens. A figure that is not read is shown as a dash with its reason, never as 0.`,
    ],
  };
}

/** The sales the Report lists, the latest first. */
export const reportSales = (rows: readonly SpotSale[]): SpotSale[] => rows.filter((row) => row.currency === "HYPE").slice(0, REPORT_SALES);

/** How long the list reaches back, for the caption of Figure 1. */
export const figureSales = (rows: readonly SpotSale[], asOf: number): SpotSale[] => windowSales(rows, "hype", asOf);
