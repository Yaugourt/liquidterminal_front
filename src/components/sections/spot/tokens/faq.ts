import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the Spot Tokens tab. The answers say how the page reads the tokens, so they say nothing a panel does
 * not do, and no count of tokens is written in them: those are on the panels.
 */
export const SPOT_TOKENS_FAQ: readonly FaqEntry[] = [
  {
    q: "What does the page list?",
    a: "Every spot token of Hyperliquid, each by its number. A token is in a pair as the base or as the quote; the tokens in no pair are listed when the pair filter is off. The outcome markets (HIP-4) and the perpetual markets are not tokens of this list.",
  },
  {
    q: "Two tokens have the same name. Which is which?",
    a: "The number is the key: Hyperliquid does not forbid two tokens with one name. Each row carries its number, and its token id in the tip of the number. The search takes a name, a full name, a number or a token id.",
  },
  {
    q: "When is a market cap shown?",
    a: "Only when the supply can be checked: the token has a supply limit, is not a bridged asset, is not new, has a price against USDC, and a list of its holders was read in which the system address holds nothing the circulating supply still counts and no holder has more than half of the balances. Otherwise the supply basis gives the first of these reasons that holds.",
  },
  {
    q: "Which holder lists are read?",
    a: "Holder lists are read for the tokens that trade the most. The volume they are read from is written under the list of all tokens; a token over it may not have its list yet. A list is renewed every few hours, and the bridged assets panel gives the age of each one.",
  },
  {
    q: "What is a bridged asset?",
    a: "A token deployed by the deployer of a known bridge. It is meant to follow an asset of another chain or market, and this page does not check that a reserve covers it. The supply it declares is that of this asset, not what circulates on Hyperliquid: the page gives no market cap for it, and writes who holds it when its holder list is read.",
  },
  {
    q: "Who is the deployer of a token?",
    a: "The address that deployed it, as the details Hyperliquid gives for the token record it. For a token Hyperliquid gives no details for, it is read in the past sale of its deploy slot, when one sale and one token have that name. A token with neither has no deployer on this page.",
  },
  {
    q: "Why is there no fully diluted value?",
    a: "The supply a token declares says what may exist, not what will. For bridged tokens and for tokens without a supply limit it means nothing.",
  },
  {
    q: "How fresh are the figures?",
    a: "The page asks again every minute. Volume, price and supply are those of the service's last read of Hyperliquid; token details and holder lists are renewed less often. Each panel carries the time of its read.",
  },
];
