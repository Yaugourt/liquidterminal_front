import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the Traders Overview. The answers say how the page counts, so they say nothing a panel does not do.
 * The section reads public chain data only: an address is not a person, and the page never labels anyone.
 */
export const TRADERS_FAQ: readonly FaqEntry[] = [
  {
    q: "Why are there three different counts of traders?",
    a: "Each counts a different thing. \"Traded\" counts addresses with at least one fill in the window, from the data source's 24 hour count and rankings. \"Listed accounts\" are the rows of the ranking file Hyperliquid publishes, which lists only part of the accounts: it is a floor, never the number of traders. \"Top traders\" are the up to 80 addresses the positioning loop picks from the 24 hour lists. The page never adds or compares one count with another.",
  },
  {
    q: "Is an address a person?",
    a: "No. One person can hold many addresses, and one address can be a vault, a protocol or a market maker. The page counts addresses and says nothing about who holds them.",
  },
  {
    q: "Who counts as a winner?",
    a: "A listed account that traded in the window (a volume above zero) and whose result over the window is above zero. An account with a result but no volume in the window, from what it holds (a position, its funding, spot tokens or a deposit in a vault), is counted apart and never among the winners.",
  },
  {
    q: "Where do the names come from?",
    a: "A name is the one the holder set in Hyperliquid's ranking file. It is shown beside the address, never instead of it, and only when it has the form of a name: no web address, no handle, not digits only. Liquid Terminal does not name anyone.",
  },
  {
    q: "What is a trade in the Top 5?",
    a: "An execution (a fill) in the last 7 days. The source also counts closed round trips, a different measure: an address can have thousands of fills and no round trip closed. The round trips are in the row's tip under their own name.",
  },
  {
    q: "Why can the list of largest positions be shorter than five?",
    a: "The copy of the cohort keeps the three largest positions of each wallet. When a wallet holds more, a hidden position could be larger than a row of the list, so the list stops before that row: it can be short, never wrong.",
  },
  {
    q: "What is a liquidation event?",
    a: "One address liquidated in one transaction, with an amount, as our liquidation table records it. A wallet liquidated several times in the window counts as several events and as one wallet.",
  },
  {
    q: "What does the median listed account mean?",
    a: "Half of the accounts in Hyperliquid's ranking file are worth less than this value now, half are worth more. It describes the listed accounts only, not all accounts. A main account counts once, with its sub-accounts added.",
  },
  {
    q: "Why does the value listed need a second reading?",
    a: "Because a few accounts that never traded, with no volume in any window of Hyperliquid's file, can hold a large part of it. The size panel gives their share and can leave them out. The money deposited in vaults also counts twice in the total: in the row of the vault and in the value of its depositors.",
  },
  {
    q: "How are the liquidated wallets of a day counted?",
    a: "From our own liquidation table, once a UTC day is closed: every wallet liquidated at least once that day counts once. A day with several hours missing from the table is left out and drawn as missing, never as a small day. The figures over 24 hours are read apart and move with the hour.",
  },
  {
    q: "What is the fee of a trader a day?",
    a: "All the fees of a closed UTC day over the number of addresses that traded in it, both from the same hourly sample. It is an average: a few large accounts pay most of the fees, so most addresses pay much less.",
  },
];
