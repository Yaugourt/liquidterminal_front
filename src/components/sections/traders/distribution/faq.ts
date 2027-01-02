import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Traders Distribution: how the listed accounts split, never who they are. */
export const DISTRIBUTION_FAQ: readonly FaqEntry[] = [
  {
    q: "Which accounts are counted?",
    a: "The rows of the ranking file Hyperliquid publishes, and only them. The file does not list every address, so every share on this page is a share of the listed accounts, never of all of Hyperliquid. A main account is one row, with its sub-accounts added to its value, its volume and its result: Hyperliquid does not document it, we measured it on accounts whose row equals the sum of the address and its sub-accounts.",
  },
  {
    q: "Why does the size of an account mean its value now?",
    a: "The file gives each account's value at the time it was written, not its value before the window. An account that lost most of its funds is in a low class whatever it held before. The classes describe where accounts stand now, not who they were when they traded.",
  },
  {
    q: "Does Result by size show that small accounts lose more?",
    a: "No. An account that lost is placed by what it has left, so losing accounts end up in the low classes by construction. The panel shows how the results of each class add up, not a cause.",
  },
  {
    q: "What does \"Half the value\" count?",
    a: "The fewest accounts that together hold half of the total, the largest first. For the value it is among the listed accounts that have traded and are worth more than $0; the legend gives the same for all the listed accounts. For the volume, the gains and the losses it is among the accounts that traded in the window, in gain or in loss.",
  },
  {
    q: "Who are the accounts that never traded?",
    a: "Accounts with no volume in any window of Hyperliquid's file, all time included. They are few and can hold a large part of the value listed, and then they bend every share of it: the size panel gives their share and can leave them out, and the concentration of the value does. The file does not say who they are, and neither does this page. HLP is one of them, because its trades are made by its inner vaults, which have rows of their own.",
  },
  {
    q: "Why is a cell of the concentration table a dash?",
    a: "When the rank reaches the number of accounts in that measure (for example the largest 10,000 when fewer accounts than that are in gain), those accounts hold all of it: a share of 100% would say nothing.",
  },
  {
    q: "Where are the vaults?",
    a: "Vaults are accounts of the file like the others. Hyperliquid counts what an account holds in vaults in the value of that account, so the money deposited in a vault is in the file twice: in the row of the vault and in the rows of its depositors. The tip of a size class gives how many vaults it holds, as a count only; none is named on this page.",
  },
  {
    q: "How is the concentration curve read?",
    a: "It follows the listed accounts from the largest down and adds up what they hold: at 100, the share held by the 100 largest. Each measure has its own order, so the 100 largest by value are not the 100 largest by gains. The scale of accounts is by powers of ten.",
  },
  {
    q: "What is a cell of the winners grid?",
    a: "The listed accounts of one size and one window that ended in gain, over those that traded in it. The size is the value now, after the result: accounts that lost sit in lower classes, so the grid describes them and explains nothing.",
  },
];
