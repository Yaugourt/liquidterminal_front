import type { FaqEntry } from "@/components/socle/Faq";

export const STAKERS_FAQ: readonly FaqEntry[] = [
  { q: "Which 100 addresses are these?", a: "The 100 addresses that staked the most on the day the page names. Each one is read again since: what it delegates and to which validators. They are ranked by what they delegate now. An address that became large after that day is not among them." },
  { q: "Where does the count of every staker come from?", a: "From a list of all stakers kept by a public explorer. Its total is checked against the stake of Hyperliquid’s register, and the list is left out when the two differ by 0.5% or more. It counts addresses, not people." },
  { q: "What are the three shares?", a: "Of the 100: the share of one address in what the addresses read delegate. Of active stake: the share in the stake of the active validators. Of its stake: the share of one validator’s stake that the 100 delegate to it." },
  { q: "Who is the largest address?", a: "This page reads no label for it, so none is written. Open it in the explorer, or track it, to follow what it does." },
  { q: "What is “in staking, not delegated”?", a: "HYPE that an address holds in its staking balance and has not given to a validator. It earns no reward there and it is not part of any validator’s stake." },
  { q: "Which staking tier does a stake reach?", a: "Wood over 10 HYPE (5% off trading fees), Bronze over 100 (10%), Silver over 1,000 (15%), Gold over 10,000 (20%), Platinum over 100,000 (30%), Diamond over 500,000 (40%). These are Hyperliquid’s figures." },
  { q: "What is “just over” a tier?", a: "The addresses that delegate up to 10% more than the amount a tier asks for, set against those up to 10% under it or at exactly it, since a tier starts strictly above. The two widths are the same. Many more on one side says that amounts are chosen around the tier; it does not say why, as these amounts are round numbers too." },
  { q: "Why are only Diamond and Platinum counted among the 100?", a: "The addresses read are the largest ones, so a count of the lower tiers among them would say nothing about the stakers as a whole. Those tiers are counted over every staker instead, when that list is read." },
  { q: "Does a large share from a few addresses say something about a validator?", a: "It says where its stake comes from, as far as these addresses go. It does not say a validator is better or worse, and this page gives no advice on whom to delegate to." },
  { q: "Why can one of the 100 delegate nothing?", a: "It was among the largest on the day of the list and has undelegated since. It stays in the list, with what it delegates today." },
];
