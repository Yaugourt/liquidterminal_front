import type { FaqEntry } from "@/components/socle/Faq";
import { ACTIVE_FAQ, MOVE_FAQ } from "../overview/faq";

export const VALIDATOR_FAQ: readonly FaqEntry[] = [
  { q: "What is this page?", a: "One validator of Hyperliquid’s register, found by its address or by the address of its signer: its stake and rank, its status, its commission and what it earned from it, the reward rate, the uptime, its own stake, and what the 100 addresses read do with it. It gives no advice on whom to delegate to." },
  ACTIVE_FAQ,
  { q: "What are the commission and the commission earned?", a: "The commission is the part of the rewards a validator keeps before paying its stakers, as written in the register. The commission earned is the sum of the daily commission lines Hyperliquid paid to the address of the validator over the 30 days before the reading, in HYPE." },
  { q: "What is the reward rate, and why is it net?", a: "The rate Hyperliquid gives for a validator over a window, net of its commission. It is not a promise and it moves with the total staked. A validator outside the active group has none." },
  { q: "What is uptime here?", a: "The uptime the register gives for the window. Hyperliquid does not define it, and gives none outside the active group. It is not a measure of the quality of a validator." },
  { q: "What is own stake?", a: "The HYPE the address of a validator delegates to itself. The documentation asks each validator for 10,000 HYPE of its own to become active, locked for one year. Other wallets of the same operator are not counted." },
  { q: "Why only 100 addresses?", a: "Hyperliquid gives delegations by staker, not by validator. The delegators and the events shown are those of the 100 addresses that were the largest stakers on the day the page names, so a list here is never all the delegators of a validator." },
  MOVE_FAQ,
  { q: "Why is the history of the stake short?", a: "Hyperliquid gives the stake of the moment only. Liquid Terminal keeps one reading of the register a day, and nothing exists before the first one. A change since that day includes the rewards." },
];
