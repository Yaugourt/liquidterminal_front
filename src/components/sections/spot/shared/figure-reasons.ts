/**
 * Why a figure of a token or of a pair does not exist: the short words a cell writes and the sentence of its tip. Every
 * page of the section says a reason with these, so one case reads the same everywhere. (The reasons of a market cap are
 * in `labels.ts`, those of a book in `book-cells.tsx`, those of a block in `reasons.ts`.)
 */

const NO_CONTEXT_PAIR = { short: "not read", long: "Hyperliquid's reading says nothing of this pair" };

export const PAIR_VOLUME_REASON = { no_context: NO_CONTEXT_PAIR, unpriced_quote: { short: "quote not priced", long: "The quote token has no price against USDC" } } as const;
export const PAIR_PRICE_REASON = { no_context: NO_CONTEXT_PAIR, no_mid: { short: "no price", long: "No price: the book has no best bid and ask" } } as const;
export const PAIR_CHANGE_REASON = {
  no_context: NO_CONTEXT_PAIR,
  no_trade: { short: "no trade", long: "No trade in 24 hours: no change" },
  no_previous_price: { short: "no earlier price", long: "One of the two prices 24 hours apart is missing" },
} as const;

const NO_CONTEXT = { short: "not read", long: "Hyperliquid's reading says nothing of this token" };
const NO_PAIR = { short: "no pair", long: "This token is in no pair" };
const QUOTE_ONLY = { short: "quote only", long: "This token is only the quote of its pairs: volume, price and supply are those of a base token" };

export const TOKEN_VOLUME_REASON = { no_pair: NO_PAIR, quote_only: QUOTE_ONLY, no_context: NO_CONTEXT, unpriced_quote: { short: "quote not priced", long: "The quote tokens of its pairs have no price against USDC" } } as const;
export const TOKEN_PRICE_REASON = {
  no_pair: NO_PAIR,
  quote_only: QUOTE_ONLY,
  no_context: NO_CONTEXT,
  no_usdc_pair: { short: "no USDC pair", long: "No pair of this token is quoted in USDC" },
  no_mid: PAIR_PRICE_REASON.no_mid,
} as const;
export const TOKEN_SUPPLY_REASON = {
  no_pair: NO_PAIR,
  quote_only: QUOTE_ONLY,
  no_context: NO_CONTEXT,
  placeholder_supply: { short: "no supply limit", long: "The supply is the technical maximum Hyperliquid writes when no limit is set" },
} as const;

export const DEPLOYER_REASON = {
  details_unread: { short: "not read", long: "The details of this token are not read" },
  no_details: { short: "no details", long: "Hyperliquid gives no details for this token" },
  no_deployer: { short: "none named", long: "The details of this token name no deployer" },
} as const;
