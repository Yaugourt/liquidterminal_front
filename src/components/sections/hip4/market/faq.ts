import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the page of one market. The answers say what the figures are made of and what the page does not do; they
 * name no deployer and no market.
 */
export const HIP4_MARKET_FAQ: readonly FaqEntry[] = [
  { q: "What is one market here?", a: "A question with its outcomes, or an outcome that belongs to no question and has two sides. The address of an outcome of a question opens its question, with that outcome chosen." },
  { q: "When is a market live, closed or settled?", a: "It is live until the closing time its description writes. Once that time has passed and Hyperliquid still lists it, it is closed and its result is not read. It is settled when it has left the list and its result is held. The state is judged when the list is read, never by your own clock." },
  { q: "What does the countdown count?", a: "The time from your own clock to the closing time. For a match that time is the start of the match, so it is not always the end of trading." },
  { q: "What is a last price?", a: "What the last trade Liquid Terminal's feed received paid, between 0 and 1, with its age at the read. It is not a probability worked out by Liquid Terminal, and it says nothing about the result." },
  { q: "Why is there no sum of the prices of a question?", a: "A sum needs the order books of all the outcomes at one time, and they are not read together. Last trades made at different times do not add up, so none is given." },
  { q: "What is the order book shown?", a: "The orders resting on the chosen outcome, followed live from HypeDexer's copy of the book through Liquid Terminal. One book serves both sides, in the prices of the first side. It follows one outcome at a time and stops when you leave the page." },
  { q: "What is the trade price history?", a: "The first, highest, lowest and last price paid in each hour of the last 14 days, and the contracts traded. An hour without a trade draws nothing." },
  { q: "What are contracts and collateral?", a: "Contracts are the shares traded over the last 24 hours, as Hyperliquid counts them; they are not dollars. The collateral is the USDC held against the tokens outstanding, by our own method: Hyperliquid does not publish it, so it is an estimate." },
  { q: "Why does a trade show one line?", a: "A trade has two sides, a buyer and a seller. The page writes it once, and names the side that took it only when the source says which it was." },
  { q: "Who writes the title and the rules?", a: "Whoever deployed the market. They are shown as Hyperliquid gives them, as plain text, without comment and without links." },
  { q: "What is left of a settled market?", a: "Its result, what each side pays, and its dates. Hyperliquid no longer lists its rules, its book or its price history." },
];
