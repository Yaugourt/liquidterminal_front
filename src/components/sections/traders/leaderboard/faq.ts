import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Traders Leaderboard: how it ranks, never who is ranked. */
export const LEADERBOARD_FAQ: readonly FaqEntry[] = [
  {
    q: "Why two sources, never mixed?",
    a: "\"Listed accounts\" are the rows of the ranking file Hyperliquid publishes: it gives each account's value now and its result and volume per window, so it can rank losses and ROI, but it lists only part of the accounts. \"All addresses\" is the data source's ranking of every address with a fill in the window: wider, but it ranks from the largest down only, by result or volume, and gives no account value. A rank from one is never compared with a rank from the other.",
  },
  {
    q: "Why is the account value the same in both tables?",
    a: "An address has one account value on the page: the one in Hyperliquid's ranking file, with the time the file was read in the column head. An address the file does not list shows a dash with that reason.",
  },
  {
    q: "Are sub-accounts counted?",
    a: "Yes, for the listed accounts. Hyperliquid's file has one row for a main account, with the value, the result and the volume of its sub-accounts added, and does not list a sub-account on its own. Hyperliquid does not document it: we measured it, on accounts whose row equals the sum of the address and its sub-accounts. The page of an address shows that address alone, so it can show less. \"All addresses\" ranks each address apart, sub-accounts included.",
  },
  {
    q: "Why is ROI empty for some accounts?",
    a: "ROI is shown only for an account worth at least $10K with at least $100K of volume in the window. Under that floor a small account with one lucky trade would fill the top with thousands of percent. The cell says which floor the account is under.",
  },
  {
    q: "What is \"Net / volume\"?",
    a: "The net result divided by the volume traded in the window, as the data source gives both. It is not a return: it says nothing of the money the address put at risk.",
  },
  {
    q: "Why is the win rate empty under 10 round trips?",
    a: "One winning round trip would read 100 %. The win rate is shown from 10 closed round trips; under that the cell says so. Trades are executions (fills), a different count: an address can have thousands of fills and no round trip closed.",
  },
  {
    q: "Does winning often mean earning?",
    a: "Not always: many small wins can be worth less than one large loss. The chart sets the share of trades won against the net result of the last 24 hours, one dot per address. The addresses are the 50 with the most volume and the 50 with the most trades, chosen by activity and not by result: the largest gains alone would only show winners. The data source does not say, for these lists, what it counts as a trade nor whether the fees are taken off.",
  },
  {
    q: "What are the no-volume accounts?",
    a: "Listed accounts with no volume in the window. Their result comes from what they hold, not from trading in the window: a position, its funding, spot tokens or a deposit in a vault. So they are never ranked with the others: the switch shows them apart.",
  },
  {
    q: "Where does the split between perps and the rest come from?",
    a: "From Hyperliquid's own portfolio history of each account, read by your browser for the first five accounts of the table. It gives the result of the whole account and the result of its perpetuals; the rest is the difference. An account can rank high with no gain on perpetuals at all, for example when the spot it holds went up. It covers the address alone: when an account earned through its sub-accounts, the table and this split can even have opposite signs, so the panel shows both results. It is also read after the ranking file.",
  },
  {
    q: "Is the day window the last 24 hours?",
    a: "Hyperliquid's file does not say whether its day is the last 24 hours or the calendar day, and the page does not decide for it. The data source does not rank a day window at all.",
  },
  {
    q: "Where do the names come from?",
    a: "Only from Hyperliquid's ranking file, where the holder sets one. It is shown beside the address, never instead of it, and only when it has the form of a name. An address is not a person: one person can hold many addresses, and one address can be a vault or a protocol.",
  },
  {
    q: "What do the two dot panels show?",
    a: "The accounts of the table, one dot each: the result of the window against the volume traded, then against the account value. They are accounts chosen for their rank, so the dots say nothing of the accounts that are not in the table.",
  },
  {
    q: "What are the largest losses?",
    a: "The same listed accounts, with the lowest net result of the window first. It is the table's own order by losses, shown beside the gains so that a ranking of winners does not stand alone.",
  },
];
