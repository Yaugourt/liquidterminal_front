import type { FaqEntry } from "@/components/socle/Faq";
import { MOVE_FAQ } from "../overview/faq";

export const FLOWS_FAQ: readonly FaqEntry[] = [
  { q: "What does the stake change measure?", a: "The stake of each validator now less its stake in the earlier register the panel names. It includes the rewards added to the stake, and every staker. It is not a count of delegations and undelegations, and no cause is given." },
  { q: "Why do the figures of the 100 addresses not add up to the stake change?", a: "The stake change covers all stakers and includes rewards. The events cover only the 100 addresses that were the largest stakers on the day the page names." },
  { q: "Is an undelegation HYPE leaving staking?", a: "No. It takes HYPE out of a validator and back to the staking balance of the address. Leaving staking is a second step, a withdrawal that waits 7 days." },
  MOVE_FAQ,
  { q: "What is waiting to leave?", a: "The withdrawals that were started and are not yet released. They are given over every address, from the list a public explorer keeps, and over the 100 addresses, read one by one at Hyperliquid." },
  { q: "Why are some days marked with a star?", a: "They are only partly counted. A window ends at the reading and begins exactly 24 hours, 7 days or 30 days before, so its first and last bars are part of an hour or a day. In the release schedule the first day counts only what is released after the reading, and the last only the withdrawals started before it." },
  { q: "Why is one address so visible in the events?", a: "The panel names the address with the most events and how many it made. The list is sorted by amount, so its small ones are at the bottom." },
  { q: "Why is there no event of every staker?", a: "Hyperliquid gives events one address at a time. No source gives the delegations and undelegations of every address." },
];
