import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Positioning tab, folded at the foot of the page. Every rule stated here is the rule the page computes with. */
export const POSITIONING_FAQ: readonly FaqEntry[] = [
  {
    q: "Who are the top traders?",
    a: "A cohort of wallets that we pick, not a list the exchange publishes. It takes the wallets with the largest 24 hour volume first, then the wallets with the best 24 hour results, until it reaches its cap of 80. A wallet that is on both lists counts once, and a wallet that traded nothing on the native markets in 24 hours is left out, since only native positions are read. The cohort is picked again at every reading, so it changes from one hour to the next, and only native perpetuals are read, no HIP-3 market.",
  },
  {
    q: "Is this the positioning of the whole market?",
    a: "No. Every figure of the ribbon, the net bias, the net positions, the table of coins and the table of top traders is about the cohort and nothing else. The cohort is a small group of large and successful wallets, so it can lean the other way from the market. The page never says \"the market is long\".",
  },
  {
    q: "What is the long share, and what is net?",
    a: "The long share is the long notional over long plus short, for the cohort's own positions: 50% is an even book, above it the cohort holds more long than short. Net is long minus short, in dollars. Both are a side, not a verdict: long and short are drawn with two neutral tones, and no side is good or bad.",
  },
  {
    q: "What do Long of OI and Short of OI mean?",
    a: "The cohort's long (or short) notional on a coin over the whole market's open interest on that coin: how much of the market's open interest the cohort holds on each side. It is a different figure from the long share, which compares the cohort's longs with its own shorts. The open interest comes from a market snapshot with its own read time, which the foot of the panel gives.",
  },
  {
    q: "Why do some coins have no history button?",
    a: "A coin needs at least three wallets of the cohort to be kept in the hourly table: with fewer there is no row for that hour. The button opens the hourly line of that coin, read only when you open it, and an hour with fewer than three wallets has no value, so the line breaks there.",
  },
  {
    q: "Why can the long share move when nobody changed their mind?",
    a: "Because the cohort is picked again at every reading: a wallet that leaves and one that comes in change the figures too. Once the hourly table records the cohort, the history shows how many wallets came in and went out, so a move that comes from the list can be told from one that comes from the positions.",
  },
  {
    q: "What are the two leaderboards?",
    a: "Rankings of all the traders the data provider ranks, over 7 days, 30 days or all time, by volume or by result; the HIP-3 one ranks the traders on HIP-3 markets by volume. They are not the cohort: a wallet is marked Cohort when it is one of the top traders of the last reading. The provider computes them while someone watches, so the first look can say it is preparing the ranking, which it asks for again by itself.",
  },
  {
    q: "Why is an address a link, and why can a cell be empty?",
    a: "An address opens in the wallet tracker, which shows any wallet. A cell is empty when the figure does not exist, for example a win rate of a wallet with no closed trade; it is never filled with a zero.",
  },
];
