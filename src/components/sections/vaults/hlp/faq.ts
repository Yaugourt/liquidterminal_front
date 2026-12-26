import type { FaqEntry } from "@/components/socle/Faq";

export const HLP_FAQ: readonly FaqEntry[] = [
  { q: "What is HLP?", a: 'The vault of the protocol. Hyperliquid\'s documentation says it "provides liquidity to Hyperliquid through multiple market making strategies, performs liquidations, supplies USDC in Earn, and accrues a portion of trading fees", and that it is community owned.' },
  { q: "Why is the value of HLP counted once?", a: "HLP is a parent vault: its value already contains its inner vaults and its own account. Adding them would count the same money twice, so the page shows the inner vaults to explain the value and never adds them to it." },
  { q: "What does HLP do with its money?", a: "The page reads where the money sits, not what is planned with it: lent in Earn as USDC, in the perp accounts of the inner vaults, or in the account of the parent. The documentation says what HLP does as a whole and not what each inner vault does: the names are the ones on-chain, shown as data." },
  { q: "Why are the positions small next to the value?", a: "Most of the value is not in positions. The accounts of HLP also hold opposite sides in many markets, so the net is smaller than the gross. The positions are a snapshot, read at the time given in the foot of the panel." },
  { q: "What is the lock-up?", a: "The documentation says a deposit in HLP can be withdrawn 4 days after your most recent deposit. HLP has no fee and no profit share." },
  { q: "Is the value of HLP its performance?", a: "No. The value includes the deposits and withdrawals of its depositors: it rises when people deposit and falls when they withdraw. The page keeps the net flow, the gain in dollars and the time weighted return of a named window apart. It never shows a yearly rate." },
  { q: "Where does the net flow come from?", a: "From the ledger of HLP, event by event: deposits minus withdrawals. Only the rows about HLP itself count: what its account moves in and out of its own inner vaults is not a depositor coming or leaving, and is in no figure." },
  { q: "How many depositors does HLP have?", a: "The page does not know. Hyperliquid gives a list of depositors and no total, and the balances listed do not add up to the value of HLP: the list is partial. The gain of the vault since its creation is not what a depositor earned: a depositor earns from the day of the deposit." },
];
