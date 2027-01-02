import type { FaqEntry } from "@/components/socle/Faq";

export const SUPPLY_FAQ: readonly FaqEntry[] = [
  { q: "What is the circulating supply?", a: "The figure Hyperliquid gives. The walk on this page starts from the maximum, takes away each part Hyperliquid counts as outside, and ends on that figure." },
  { q: "What is the emissions reserve?", a: "HYPE set aside for future emissions. It counts in the total supply and not in the circulating supply." },
  { q: "What does removed from max supply mean?", a: "The difference between the maximum and the total supply. Hyperliquid gives both figures; this HYPE no longer exists in the total." },
  { q: "Is the HYPE of the Assistance Fund burned?", a: "What can be read is that the address holds it. It is outside the circulating supply and still in the total supply." },
  { q: "Why is the staked share given of the total supply?", a: "Part of the staked HYPE belongs to an address outside the circulating supply. A share of the circulating supply would mix the two." },
  { q: "Why do holders not add up to the supply?", a: "The list of holders and the supply come from two sources, read at two times. The page shows the gap between them. Its cause is not established." },
  { q: "Is an address a person?", a: "No. One person can hold many addresses, and one address can hold HYPE for many people. System addresses are named when they are known." },
  { q: "What is the launch balance?", a: "The HYPE each address was given when HYPE was created. It says nothing about what the address holds today." },
  { q: "Did the launch wallets sell their HYPE?", a: "This page cannot tell. It reads what each wallet holds on HyperCore, spot plus staked. HYPE sent to HyperEVM or to another wallet of the same owner looks the same as HYPE that was sold." },
  { q: "How are the staking rewards of a day worked out?", a: "The active stake times the yearly rate the validators predict, over 365. It is an estimate at the rate of the reading: the rates of past days are not kept." },
];
