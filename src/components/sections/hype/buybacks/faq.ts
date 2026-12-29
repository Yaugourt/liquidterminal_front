import type { FaqEntry } from "@/components/socle/Faq";

export const BUYBACKS_FAQ: readonly FaqEntry[] = [
  { q: "What is the Assistance Fund?", a: "An address of the Hyperliquid protocol that buys HYPE on the spot market and keeps it. Its balance and its trades are public, and this page reads them." },
  { q: "Is the HYPE it buys burned?", a: "What can be read is that the address holds it. This HYPE is outside the circulating supply Hyperliquid gives, and it is still in the total supply." },
  { q: "What does a day cover?", a: "A UTC day, from 00:00 to 24:00. The day in progress is drawn lighter and is in no average." },
  { q: "Why is a bar broken?", a: "One day can be many times the others. Drawn to scale it would flatten the rest, so its bar is cut and its true total is written above." },
  { q: "What is a hatched column?", a: "A day or an hour that was not read in full. It is never drawn as zero, and it is in no total and no average." },
  { q: "How is the price paid computed?", a: "Dollars spent divided by HYPE bought over the same day or window. The average entry is another figure: Hyperliquid computes it over the fund's whole life, and we do not recompute it." },
  { q: "How big a buyer is the fund?", a: "The page divides the HYPE the fund bought in a UTC day by the HYPE traded that day on HYPE/USDC, from the daily candle of that pair. Perps and the other HYPE pairs are not in that volume, so it is a share of one market and not of all HYPE trading." },
  { q: "At which hour does the fund buy?", a: "The page sorts the closed hours it read by hour of the UTC day and takes the median of each, so one large hour does not lead. It also says whether the first hour is the same in both halves of the days. It describes the days read, not a schedule of the fund." },
  { q: "Do purchases equal the income?", a: "No. The page puts them side by side for the days where both were read. Income includes parts that never reach the fund, and the reserve payment arrives in one piece." },
  { q: "What is an execution?", a: "One fill of the fund's orders. A large order is filled in many pieces, so the number of executions is not a number of decisions." },
];
