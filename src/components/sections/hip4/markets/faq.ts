import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the HIP-4 Markets tab. The answers say what the figures are made of and what the page does not do; they
 * name no deployer and no market.
 */
export const HIP4_MARKETS_FAQ: readonly FaqEntry[] = [
  { q: "What is listed here?", a: "Every outcome market open on Hyperliquid, one row per market. A market is a question, with its outcomes, or an isolated outcome that belongs to no question." },
  { q: "When is a market live, and when is it awaiting settlement?", a: "A market is live until the closing time its description writes. Once that time has passed and Hyperliquid still lists the market, it is awaiting settlement. Both are judged at the reading of the market list, never at your own clock." },
  { q: "What is the closing time?", a: "The one the market's own description writes: a time, an expiry, or a scheduled start or decision. For a match it is the start of the match, so it is not always the end of trading. A market that writes none shows none." },
  { q: "What is the last price?", a: "The price of the last trade Liquid Terminal's feed received on the market, between 0 and 1, with its age at the read. For a question it is the price of one of its outcomes, named under the figure. It is what somebody paid, not a probability worked out by Liquid Terminal." },
  { q: "How are the odds by strike made?", a: "From the markets that ask whether a price ends above a level at a given time. The odds are the middle of each market's order book: a quote, not a trade, and not a forecast by Liquid Terminal. One deployer is drawn at a time, with at least five strikes that agree. A strike that reads likelier than a lower one cannot be right, so it is an open dot the line does not go through. A market with an empty book is left out, and so are the markets that ask whether a price is touched on the way." },
  { q: "Why are some prices a dash?", a: "The feed may have received no trade on the market yet, or the trades may not be read at all. A market awaiting settlement shows none: what was paid before it closed says nothing about its result. A price is never guessed from another market." },
  { q: "What are contracts and collateral?", a: "Contracts are the shares traded over the last 24 hours, as Hyperliquid counts them; they are not dollars. The collateral is the USDC held against the tokens outstanding, by our own method: Hyperliquid does not publish it, so it is an estimate." },
  { q: "How is the list sorted and filtered?", a: "By contracts, collateral, closing time or title, in either direction, and by category, deployer or state. A market with no value for the measure sorted by comes last. The deployer filter lists every name of the registry, even one with no open market." },
  { q: "Where do the titles come from?", a: "They are written by whoever deployed the market and are shown as Hyperliquid gives them, without comment." },
];
