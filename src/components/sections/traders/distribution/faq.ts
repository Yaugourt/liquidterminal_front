import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Traders Distribution: how the listed accounts split, never who they are. */
export const DISTRIBUTION_FAQ: readonly FaqEntry[] = [
  {
    q: "Which accounts are counted?",
    a: "The rows of the ranking file Hyperliquid publishes, and only them. The file does not list every address, so every share on this page is a share of the listed accounts, never of all of Hyperliquid. A main account is one row, with its sub-accounts added to its value, its volume and its result.",
  },
  {
    q: "Why does the size of an account mean its value now?",
    a: "The file gives each account's value at the time it was written, not its value before the window. An account that lost most of its funds is in a low class whatever it held before. The classes describe where accounts stand now, not who they were when they traded.",
  },
  {
    q: "Does Result by size show that small accounts lose more?",
    a: "No. An account that lost is placed by what it has left, so losing accounts end up in the low classes by construction. The table shows how the results of each class add up, not a cause.",
  },
  {
    q: "What does \"Half of the value\" count?",
    a: "The fewest listed accounts that together hold half of the total, the largest first. For the volume, the gains and the losses it is among the accounts that traded in the window, in gain or in loss.",
  },
  {
    q: "Why is a cell of the concentration table a dash?",
    a: "When the rank reaches the number of accounts in that measure (for example the largest 10,000 when fewer accounts than that are in gain), those accounts hold all of it: a share of 100% would say nothing.",
  },
  {
    q: "Where are the vaults?",
    a: "Vaults are accounts of the file like the others. The tip of a size class gives how many vaults it holds, as a count only; no vault and no address is named on this page.",
  },
];
