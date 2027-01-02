import type { FaqEntry } from "@/components/socle/Faq";
import { ACTIVE_FAQ, GROUP_FAQ, THIRD_FAQ } from "../overview/faq";

export const SET_FAQ: readonly FaqEntry[] = [
  ACTIVE_FAQ,
  { q: "What does the reward rate mean?", a: "The rate Hyperliquid gives for a validator, net of its commission, over the window chosen. It moves with the total staked and is not a promise. A validator outside the active group has none." },
  { q: "What is own stake?", a: "The HYPE the validator’s own address delegates to itself. The documentation requires at least 10,000 HYPE, locked one year. Other wallets of the same operator are not counted." },
  THIRD_FAQ,
  GROUP_FAQ,
  { q: "Why is there no history of the stake?", a: "Hyperliquid gives the stake of the moment only. Liquid Terminal keeps one reading of the register a day: the Overview says since when, and the page of a validator gives its change since the first one." },
];
