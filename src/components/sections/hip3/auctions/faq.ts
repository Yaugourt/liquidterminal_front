import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the HIP-3 Auctions tab. The answers say how the tab reads the auction, so they say nothing a panel
 * does not do; what a dash means is in the Overview's FAQ and in the Report's method, not repeated here.
 */
export const HIP3_AUCTIONS_FAQ: readonly FaqEntry[] = [
  {
    q: "What is the deploy auction?",
    a: "A builder buys the right to deploy a market on a HIP-3 DEX at an auction in HYPE that every deployer shares. The price starts high and falls in a straight line to a floor of 500 HYPE over the length of the slot, 31 hours. The first deployer to pay the current price takes the slot, and the next slot begins at once.",
  },
  {
    q: "What starts the next slot?",
    a: "A slot that found a taker is followed by one that starts at twice the price it cleared at. A slot that nobody took is followed by one that starts at the floor, and a slot that starts at the floor does not fall.",
  },
  {
    q: "Why does the price not move on the page?",
    a: "It is the price at the moment the service read the auction, and the foot of the panel says when. The price keeps falling between two reads; the page runs no clock of its own, so every figure on it is one that was read.",
  },
  {
    q: "Where does the price come from?",
    a: "From the rule of the auction applied at the time of the read, which the service checks against the price Hyperliquid itself reports. When the two differ by more than 0.05 HYPE the page shows Hyperliquid's price and says by how much the rule was off.",
  },
  {
    q: "What does taken after mean?",
    a: "How long into the slot a taker came, worked out from the price it cleared at on the straight fall. It is an estimate; the price is the source's. A slot that starts at the floor has no fall to measure it from.",
  },
  {
    q: "Why do most auctions show no winner?",
    a: "HypeDexer names the winner and the market for only some of the cleared auctions. The page leaves the rest empty rather than guess, and never pairs an auction with a registration: the auctions come from HypeDexer, the registrations from the service's own record of the deploy feed.",
  },
  {
    q: "What is the gas of a registration?",
    a: "The figure the deploy feed gives for a registration, in HYPE. The feed signs it and its meaning is not settled, so the page shows its size unsigned, never adds it up and never writes it in dollars.",
  },
];
