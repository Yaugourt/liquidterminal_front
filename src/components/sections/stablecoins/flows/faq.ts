import type { FaqEntry } from "@/components/socle/Faq";

export const FLOWS_FAQ: readonly FaqEntry[] = [
  { q: "What does this page count?", a: "The USDC that crossed between HyperEVM and HyperCore over the last 24 full hours, both ways, from the ledger of the USDC system address. In is what the address credited to HyperCore accounts. Out is what accounts sent to the address, the documented way to HyperEVM. The hour in progress is left out." },
  { q: "What is not in it?", a: "The legacy Arbitrum bridge, and every move between HyperCore accounts: spot, perps, transfers. The net is the net of the HyperEVM route, not of HyperCore as a whole." },
  { q: "Does Out mean a withdrawal?", a: "Not always. The documentation says a send to the system address is credited to the sender on HyperEVM. What the sender does with it there is not read, so the page says sent out, not withdrawn from Hyperliquid." },
  { q: "Why no mints and burns here?", a: "The public node serves recent blocks only, so a whole day cannot be read. The Supply tab shows the last 900 blocks, about 15 minutes, for what they are." },
  { q: "What is the linked contract?", a: "The contract that ties USDC to HyperCore. It holds part of the USDC reserve, and many credits name it as the receiver. The row of the ledger does not say which user stands behind them, so the page names nobody." },
  { q: "Why does the history by day start so late?", a: "The ledger holds a day in several pages of 2,000 rows, and cannot be asked for months at once. Liquid Terminal writes down each full hour since its record started: the days before cannot be read. An hour that was missed is left out and counted as missing, never as zero." },
];
