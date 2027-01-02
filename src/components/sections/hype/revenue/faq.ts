import type { FaqEntry } from "@/components/socle/Faq";

export const REVENUE_FAQ: readonly FaqEntry[] = [
  { q: "What is counted as protocol income?", a: "The fees of perps, spot and HIP-4, the auctions of spot tickers and HIP-3 slots, the priority fees burned, and the reserve yield on USDC. Each has its own line, and each line says how it is obtained." },
  { q: "Is this what HYPE holders receive?", a: "No. It is what the protocol takes in. Part of it goes to other parties, and the split is not published for all of them." },
  { q: "What is measured and what is estimated?", a: "Measured is counted or paid in dollars. Estimated is worked out by us: spot fees double the share the protocol keeps, and HYPE paid for HIP-3 auctions and priority fees is valued at the close of its day. Estimates are hatched on every chart." },
  { q: "Why show averages without the reserve payment?", a: "The reserve yield comes in one large payment about once a month. It lifts the average of any window that contains it, so both figures are given." },
  { q: "What does the income in HYPE show?", a: "The income of a UTC day divided by the close of HYPE that day: how much HYPE that income would buy. It is a measure, not a purchase. It falls when the income falls, and also when HYPE costs more. Part of the income is estimated, and the panel gives that part." },
  { q: "Why does the chart start later than the totals?", a: "Spot auctions are known from the start, the fees of perps and spot only from a later day. A day without its fees would look like a day of low income, so the charts begin when the fees are known. The earlier auctions are in the All column." },
  { q: "Why does a recipient have no amount?", a: "Because no source we read publishes it. The page leaves the figure out and does not guess it." },
  { q: "When is the next reserve payment?", a: "It is called expected: the date is inferred from the interval between the past payments. If that date passes and no payment is found, the page says it was not received yet." },
  { q: "What is a quarter so far?", a: "The current calendar quarter, up to the last full day read. It is not a full quarter and is not comparable as such." },
];
