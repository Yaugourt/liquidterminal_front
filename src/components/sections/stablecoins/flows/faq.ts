import type { FaqEntry } from "@/components/socle/Faq";

export const FLOWS_FAQ: readonly FaqEntry[] = [
  { q: "What does this page count?", a: "The USDC credited to HyperCore accounts from HyperEVM over the last 24 full hours, read from the ledger of the USDC system address, page after page until the window is whole. The hour in progress is left out." },
  { q: "What is not in it?", a: "The legacy Arbitrum bridge, and every move between HyperCore accounts: spot, perps, transfers. It is USDC that moved from HyperEVM to HyperCore, nothing more." },
  { q: "Why no withdrawals and no net flow?", a: "The ledger shows accounts sending USDC to the system address. The documentation describes the send, not a way to follow that USDC on HyperEVM, so the page does not call it a withdrawal and gives no net flow." },
  { q: "Why no mints and burns here?", a: "The public node serves recent blocks only, so a whole day cannot be read. The Supply tab shows the last 900 blocks, about 15 minutes, for what they are." },
  { q: "What is the linked contract?", a: "The contract that ties USDC to HyperCore. It holds part of the USDC reserve, and many credits name it as the receiver. The row of the ledger does not say which user stands behind them, so the page names nobody." },
  { q: "Why only 24 hours?", a: "The ledger holds a day in several pages of 2,000 rows. A longer window needs a stored series, which does not exist yet: it will appear here when it can be answered." },
];
