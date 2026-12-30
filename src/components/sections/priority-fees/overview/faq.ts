import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Priority fees Overview. Every answer is from the Hyperliquid docs (priority fees) or from how this page reads its data. */
export const PRIORITY_FEES_FAQ: readonly FaqEntry[] = [
  { q: "What is a priority fee on Hyperliquid?", a: "A fee in HYPE an order can pay to be placed ahead of the other orders of the same block. Hyperliquid burns it: nobody receives it." },
  { q: "What are the two kinds of priority?", a: "The order priority is paid by an order, up to 8 basis points of its value. The gossip priority is an auction for the right to receive the network's data earlier, won by the IP of a node. The page shows them apart and never adds them." },
  { q: "Which orders are counted?", a: "The fills that paid an order priority fee, as the data source records them. Whether a resting order that paid and never filled is counted is not confirmed yet: the page says to verify." },
  { q: "Why are the amounts in HYPE?", a: "The fee is paid and burned in HYPE. The dollar figures are estimates at the HYPE price of the read (or the close of each day for the daily series) and are written est." },
  { q: "What is the rate of a fill?", a: "The HYPE it paid times the HYPE price, divided by the value of the fill, in basis points. It is an estimate: the price of the read is not the price of the fill." },
  { q: "Is paying for priority becoming normal?", a: "Two daily lines answer it: the fills that paid over every fill of Hyperliquid, and the addresses that paid. They can part ways: more addresses can pay while the share of the fills stays the same. A day without a count is a break in the line, not a zero." },
  { q: "Who are the payers?", a: "Addresses, not people: one trader can use several addresses, and one address can be a program. The ranking lists the 100 addresses that paid most in the window." },
  { q: "Are the payers always the same addresses?", a: "The page keeps the ranking of each day and compares its 100 largest payers with the rankings kept of the 30 days before: an address in none of them is counted as new. A new address is not always a new payer: it may have paid less before and not been ranked, and one trader can open a new address." },
  { q: "How does a gossip auction work?", a: "Three slots run auctions of 180 seconds. Each starts at 10 times the price that won the previous one, falls during the auction, and never goes under 0.1 HYPE. The first bid at the current price wins." },
  { q: "Why does a gossip auction have no price?", a: "The data source stores the closing price of some auctions only. The burn adds those and counts the others, so it is a floor." },
  { q: "How is the price of the other auctions known?", a: "From the next one: Hyperliquid starts each auction at 10 times the previous winning price of its slot, so a tenth of that start is the price. It needs a next auction that was read and names a winner. An auction sold to nobody and the newest of each slot have no price, and the panel counts them." },
  { q: "Why are IPs masked?", a: "A gossip auction is won by the IP of a node, not by a wallet. The page hides the last number of each IP." },
  { q: "How fresh are the figures?", a: "Each panel shows when its data was read. The live auctions are read every 20 seconds, the last fills every minute, the 24 hour window every 5 minutes, the daily series every hour." },
];
