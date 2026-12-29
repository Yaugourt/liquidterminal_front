import type { FaqEntry } from "@/components/socle/Faq";
import type { Hip4ActivityStep } from "@/services/hip4";

/**
 * The one day Hyperliquid's own count was compared with: a single check made by hand on 21 Dec 2026, not a reading the
 * page renews. It is written only when the series shows a step on that very day.
 */
const CHECKED_STEP = Date.UTC(2026, 10, 25);
const CHECK = "On 25 Nov 2026 Hyperliquid's own trade count on 12 markets rose 2.9 times the same day: more trades, not a change of counting (checked 21 Dec 2026).";

const STEP_ANSWER =
  "A dashed line marks a day the fills step up without the buy notional following: at least twice the fills of the day before, then, over the seven days from it, a mean of fills at least twice that of the seven days before and rising at least 1.67 times more than the mean buy notional. The cause of a step is not read.";

/**
 * The questions of the HIP-4 Activity tab. The answers say how the figures are counted, so they say nothing a panel does
 * not do. A step is described, never explained.
 * @param steps The steps of the series on screen; the dated check is added when its day is one of them.
 */
export function hip4ActivityFaq(steps: readonly Hip4ActivityStep[]): FaqEntry[] {
  const checked = steps.some((step) => step.at === CHECKED_STEP);
  return [
    { q: "What is a fill?", a: "One user's side of an execution: a trade between two users makes two fills, one for the buyer and one for the seller, with the same price and the same size. Splits, merges and negations are not trades and are left out." },
    { q: "Are fills, contracts and dollars the same?", a: "No. A fill is a line, a contract is a share of an outcome, and buy notional and fees are in USDC. None of the three is added to another." },
    { q: "Why do the fills jump on some days?", a: checked ? `${STEP_ANSWER} ${CHECK}` : STEP_ANSWER },
    { q: "Where do the figures come from?", a: "The days, the hours, the fill sizes and the latest fills come from HypeDexer, a data indexer. The contracts of the last 24 hours and the markets come from Hyperliquid. The two are never mixed inside one figure." },
    { q: "Why is the current day not drawn?", a: "It is not over. The history and the hours hold complete UTC days only, so two bars can be compared." },
    { q: "What is fills per user?", a: "The fills of a day divided by its distinct users. It is an average over the addresses with a fill that day: it does not say how the fills are spread, and a few addresses can make many of them. One person can hold several addresses." },
    { q: "What is a distinct user?", a: "An address with at least one fill in the period, a day or an hour. Distinct users are never added across days or hours, since one address can be in several." },
    { q: "How is the hour of the day computed?", a: "For each UTC hour, the mean of that hour over the complete days of the period written under the title. A period never crosses a step, so its mean is made of days counted alike." },
    { q: "What do the fill sizes count?", a: "Every trade line the live feed delivered in the running UTC hour and the 23 before it, by the number of contracts on the line. It is a count of what was received: the panel says since when it counts, and how much of that time it covers when a part is missing." },
    { q: "Does the page say what will happen?", a: "No. A price is what a fill was done at. The page gives no advice and highlights no market: a ranking is a sort by a measure it names." },
  ];
}
