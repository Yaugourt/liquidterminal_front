import type { FaqEntry } from "@/components/socle/Faq";

export const OVERVIEW_FAQ: readonly FaqEntry[] = [
  { q: "Where does the circulating supply come from?", a: "It is the figure Hyperliquid gives. It leaves out the emissions reserve, one address Hyperliquid counts as non-circulating, the HYPE held by the Assistance Fund, and the zero and dead addresses. The market cap is that figure times the price of the HYPE/USDC spot pair." },
  { q: "Does HYPE fall more when BTC falls?", a: "The page counts it: of the days BTC closed lower than the day before, how many saw HYPE lose more than BTC, and how many saw it rise. A daily change goes from one 00:00 UTC close to the next. It describes past days and forecasts nothing." },
  { q: "What is the protocol income?", a: "What the protocol takes in: the fees of perps, spot and HIP-4, the auctions of spot tickers and of HIP-3 slots, the priority fees burned, and the reserve yield on USDC. It is not what a holder of HYPE receives." },
  { q: "What do measured and estimated mean?", a: "Measured is counted or paid in dollars. Estimated is worked out: the spot fees double the share the protocol keeps, and the amounts paid in HYPE for HIP-3 auctions and priority fees are valued at the close of their day. Estimated parts are hatched on every chart." },
  { q: "Why is the income also given without the reserve payment?", a: "The reserve yield arrives as one large payment about once a month. In a short window it can weigh more than all the fees, so the page always gives the figure without it beside the figure with it." },
  { q: "Is the HYPE of the Assistance Fund burned?", a: "The page says what can be read: the address holds it. The fund buys HYPE on the spot market and keeps it. HYPE removed from the maximum supply is a separate line." },
  { q: "What is the average entry of the fund?", a: "Hyperliquid computes it from the fund's trades and gives it with the balance. We show it as given and do not recompute it." },
  { q: "When is the next reserve payment?", a: "Hyperliquid publishes no calendar that we read. The date is inferred from the interval between the past payments, so it is called expected, and the page says so if the date passes with no payment." },
  { q: "What is a day that is not read?", a: "A day for which the page has no complete reading. It is drawn as a hatched column over the full height and is in no average. It is never drawn as zero." },
];
