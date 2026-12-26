import type { FaqEntry } from "@/components/socle/Faq";

export const USER_VAULTS_FAQ: readonly FaqEntry[] = [
  { q: "What does this tab list?", a: "Every open vault led by a user in the public list of vaults of Hyperliquid. HLP and its inner vaults are not user vaults: they have their own tab. Closed vaults are not counted." },
  { q: "Why are only some vaults read one by one?", a: "Hyperliquid gives the return of a vault, its net flow and its leader share one vault at a time. The open vaults worth $100K or more are read; they hold most of the value. For the others those columns are not shown and no figure is extrapolated." },
  { q: "Where does the gain of a vault come from?", a: "For the vaults read one by one it comes from their own answer, the same one as their return and their net flow. For the other vaults it comes from the list of all vaults, which can differ a little for the same vault." },
  { q: "Is the value of a vault its performance?", a: "No. The value of a vault includes the deposits and withdrawals of its depositors. The page keeps the net flow, the gain in dollars and the return of a named window apart." },
  { q: "What is the return?", a: "The return is time weighted: the product, over the points of Hyperliquid, of 1 + (change of gain / value at the start of the interval), deposits left out. It is given for a named window and the page shows no yearly rate." },
  { q: "Why can a return be a dash?", a: "The return weighs every interval the same whatever the capital in it, while the gain adds the dollars. A gain on a small base and a larger loss on a big base can give a positive return and a negative gain. When the two signs differ, no return is shown." },
  { q: "What is the leader share, and what is the 5% minimum?", a: "The part of the vault the leader holds. A leader must keep at least 5% of the vault. A vault is described by the figure only: the page says nothing about why." },
  { q: 'What does "deposits off" mean?', a: "The leader switched deposits off and the vault is still open. It is known only for the vaults read one by one; a vault not read has no mark, which does not mean its deposits are on." },
  { q: "Why is there no depositors column?", a: "Hyperliquid gives a list of depositors and no total, one vault at a time. The page of a vault shows that list, and says when it is partial." },
  { q: "How do I find a closed vault?", a: 'Search its address: the search then looks at the closed vaults too. "Show closed" adds them to any other search. They are in no figure, count or total of the page.' },
  { q: "What is the table sorted by?", a: "By value, until you choose another column. A sort on return, net flow or leader share only orders the vaults read one by one. No sort is a ranking of quality." },
  { q: "Is the name of a vault a recommendation?", a: "No. A name is the one the leader gave the vault, shown as Hyperliquid gives it, as plain text. The page does not check what a vault says about itself and does not rank vaults by quality." },
];
