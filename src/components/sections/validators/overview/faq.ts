import type { FaqEntry } from "@/components/socle/Faq";

export const ACTIVE_FAQ: FaqEntry = { q: "What are active, jailed and inactive validators?", a: "The active validators are the ones with the most stake: they sign blocks. A jailed validator was removed from the active group by the votes of its peers and earns nothing meanwhile. An inactive one is neither. Jailing is not slashing: Hyperliquid has no automatic slashing." };
export const THIRD_FAQ: FaqEntry = { q: "What does “over one third” mean?", a: "The fewest validators, largest first, that together hold more than one third of the active stake. A quorum is more than two thirds, so more than one third can block one." };
export const GROUP_FAQ: FaqEntry = { q: "Why are some validators grouped?", a: "Validators whose name starts with the same text are shown as one group. The chain records no operator, so a shared name does not prove that one party runs them." };
export const MOVE_FAQ: FaqEntry = { q: "What is a move?", a: "An undelegation followed within 24 hours by a delegation of the same address to another validator. It is one row, from one validator to the other, and it is never new stake. The two are matched by amount, the oldest undelegation first, so part of an amount can be moved. It is inferred: the chain does not link the two." };

export const OVERVIEW_FAQ: readonly FaqEntry[] = [
  { q: "What does “Staked HYPE” add up?", a: "The stake of every validator in Hyperliquid’s register, the active ones and the others." },
  { q: "Why is the share taken of the total supply?", a: "The page divides by the total supply of HYPE, as the HYPE section does. The circulating supply leaves out some staked HYPE, so a share of it could mislead." },
  { q: "What is the reward rate?", a: "The rate Hyperliquid gives for a validator, net of its commission, over a window. The page averages the active validators weighted by their stake. It moves with the total staked and is not a promise." },
  ACTIVE_FAQ,
  THIRD_FAQ,
  GROUP_FAQ,
  { q: "Why does the concentration by day differ from the one above?", a: "The concentration of today is taken over the active stake. Day by day, the page takes the stake of every registered validator, active or not, because the days from before Liquid Terminal kept the register come without their status. The validators are grouped by the name they have today." },
  { q: "Who are the 100 addresses?", a: "The addresses that were the 100 largest stakers on the day the page names, each read again since. An address that became large after that day is not among them. The queue of withdrawals is also given over every address." },
];
