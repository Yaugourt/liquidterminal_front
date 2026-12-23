import type { FaqEntry } from "@/components/socle/Faq";

export const OVERVIEW_FAQ: readonly FaqEntry[] = [
  { q: 'What does "Total value" add up?', a: "The value of HLP plus the value of every open user vault, from the public list of vaults of Hyperliquid. HLP is counted once: it contains its inner vaults, which are not added. Closed vaults are not counted." },
  { q: "Is a vault's value its performance?", a: "No. The value of a vault includes the deposits and withdrawals of its depositors: it rises when people deposit and falls when they withdraw. The page keeps the net flow, the gain in dollars and the return of a named window apart." },
  { q: "What is the net flow?", a: "Deposits minus withdrawals over a window. For HLP it is read event by event in its ledger. For the user vaults read it is derived: the change of value of the window minus its gain, from the two series of the same reading." },
  { q: "What is the return, and why is there no yearly rate?", a: "The return is time weighted: the product, over the points of Hyperliquid, of 1 + (change of gain / value at the start of the interval), deposits left out. It is given for a named window and never annualised: a rate over a short window says little about a year." },
  { q: "Why can a vault gain dollars and show no return?", a: "The gain is in dollars; the return weighs every interval the same whatever the capital in it. A vault that lost money while it was large and gained while it was small can have a negative gain and a positive return. When the two have opposite signs over a window the page shows no return and says why." },
  { q: "Why do the flow and gain panels cover some vaults only?", a: "Each vault needs a reading of its own for its series. The open user vaults worth $100K or more are read one by one and hold most of the value; the others are not read and no total is extrapolated. The lists rank these vaults only." },
  { q: "Why is there no depositors column?", a: "Hyperliquid gives a list of depositors and no total. The HLP tab and the page of a vault show that list, and say when it is partial." },
  { q: "What is a closed vault?", a: "A vault its leader closed. Closed vaults are in no figure of this page. The User vaults tab can show them, to find one." },
  { q: "Is a vault's name a recommendation?", a: "No. A name is the one the leader gave the vault, shown as Hyperliquid gives it, as plain text. The page does not check what a vault says about itself and does not rank vaults by quality." },
];
