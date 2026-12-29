import type { FaqEntry } from "@/components/socle/Faq";
import { SPOT_NEW_TOKEN_DAYS } from "@/services/spot";

/**
 * The questions of the Spot Overview. The answers say how the page reads the market, so they say nothing a panel does not
 * do, and no count of tokens or pairs is written in them: those are on the panels.
 */
export const SPOT_FAQ: readonly FaqEntry[] = [
  {
    q: "What does the page count?",
    a: "The spot pairs of Hyperliquid and the tokens they trade. The outcome markets (HIP-4) and the perpetual markets are not counted here. A pair with no trade in 24 hours is counted among the pairs, and has no change.",
  },
  {
    q: "How is volume converted to dollars?",
    a: "Hyperliquid gives the volume of a pair in its quote token. It is multiplied by the price of that token against USDC, and by 1 for a USDC pair. A pair whose quote has no price against USDC is left out of the volumes, and the panel of quote assets says how many.",
  },
  {
    q: "What is a day in the volume by day?",
    a: "A complete UTC day; the day in progress is not drawn. The volume of a pair on a day is the base volume of its daily candle times its close, so it is close to the dollar volume but not equal to it. While some pairs have no candle yet, the panel says how many it holds and gives no total.",
  },
  {
    q: "What are the spot fees?",
    a: "What the spot market paid between two readings of the cumulative fee counters about 24 hours apart, and its share of the fees of all of Hyperliquid over the same window. The window is written under the figures.",
  },
  {
    q: "How are the movers chosen?",
    a: "Among the pairs that traded at least the chosen volume in 24 hours. The change is the mark price against the mark price 24 hours before. The pairs that did not move are counted apart.",
  },
  {
    q: "Why is there no market cap for the whole spot market?",
    a: "Adding the market caps of the tokens gives a figure that means nothing: a bridged asset declares the supply of the asset it is meant to follow, and some tokens carry the technical maximum as their supply. A market cap is a token's, and it is shown only when it is verified.",
  },
  {
    q: "When is a market cap shown?",
    a: `Only when the supply can be checked: the details of the token are read, its supply has a real limit, it is not a bridged asset, it is at least ${SPOT_NEW_TOKEN_DAYS} days old, it has a price against USDC, its holder list is read, the system address holds no reserve that the circulating supply still counts, and no holder has more than half of the balances. It is the circulating supply times that price. The page never shows an estimate.`,
  },
  {
    q: "What is a bridged asset?",
    a: "A token deployed by the deployer of a known bridge, meant to follow an asset of another chain or market. This page does not check that a reserve covers it. Its declared supply is that of this asset, so most of it is not in circulation on Hyperliquid.",
  },
  {
    q: "What are the latest deploys?",
    a: "The newest tokens, those with the highest numbers in Hyperliquid's list. What each paid, when and by whom comes from the token's own details, or from the list of the auction's sales for a token Hyperliquid gives no details for. What is not known reads not read, never 0.",
  },
  {
    q: "How does the deploy auction work?",
    a: "Deploying a token is bought in a slot of the auction. The price starts high and falls in a straight line to a floor over the slot, unless somebody buys it first. The page gives the price as it was at the time of its read, so it does not move between two reads.",
  },
  {
    q: "How fresh are the figures?",
    a: "The page asks again every minute. The market figures are those of the service's last read of Hyperliquid, and the fees, the daily volumes and the holder lists are renewed less often. Each panel carries the time of its read.",
  },
];

/** Asked only once the spot against perp panel has figures. */
export const PERP_GAP_FAQ: FaqEntry = {
  q: "What does spot against perp show?",
  a: "For each hour, the closing price of a spot pair over the closing price of the perp of the same asset, less 1, in basis points. UBTC, UETH and USOL are bridged tokens set against the BTC, ETH and SOL perps. Under 0 spot is cheaper. It is not the cost of a trade: fees, funding and the spread are not counted.",
};
