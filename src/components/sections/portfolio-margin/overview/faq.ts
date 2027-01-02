import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the Portfolio margin page. The mechanism is the one Hyperliquid's documentation gives (page
 * "Portfolio margin", read 2026-12-18 and again 2027-01-01, no rule changed); the answers say how the page reads it, so they say nothing a panel does not do.
 */
export const PM_FAQ: readonly FaqEntry[] = [
  {
    q: "What is portfolio margin?",
    a: "A Hyperliquid account mode where spot balances and cross margin perpetual positions share one margin. When a balance falls short, the account borrows it automatically against the collateral it holds, up to a limit. The borrowable tokens it does not use for trading earn interest.",
  },
  {
    q: "Which tokens are lent and which are collateral?",
    a: "The page takes it from each reserve as Hyperliquid reads it. A reserve with a loan-to-value above 0 is collateral: accounts borrow against it, and Hyperliquid's documentation gives no borrow cap for it. A reserve at 0 is lent and borrowed. The list is built from the read, so a reserve Hyperliquid adds shows up by itself.",
  },
  {
    q: "How is the borrow rate set?",
    a: "Hyperliquid's documentation gives the curve for stablecoins: 5% a year plus 4.75 times the utilization above 80%, compounded continuously. Suppliers earn the interest borrowers pay, in proportion to what they supply, less the 10% the protocol keeps as a buffer for future liquidations.",
  },
  {
    q: "What is the portfolio margin ratio?",
    a: "Hyperliquid's own measure of how close an account is to liquidation: the largest, over the tokens it can borrow, of its maintenance requirement over its liquidation value. An account becomes liquidatable when the ratio is above 0.95. The page shows the ratio Hyperliquid gives, it does not compute its own.",
  },
  {
    q: "Why does the page count only some accounts?",
    a: "Hyperliquid gives the reserves as totals, not the list of accounts that borrow or supply. Liquid Terminal checks the accounts of Hyperliquid's leaderboard worth $10k to $25M and keeps the ones in portfolio margin mode. The documentation also lets in a smaller account that has more than $5M of weighted volume: those are not checked. The accounts found hold part of what is borrowed, and the page says which part: it never presents them as all of them.",
  },
  {
    q: "How is the effect of a fall of HYPE estimated?",
    a: "With the formula of Hyperliquid's documentation, on each account with debt the scan found. The HYPE posted loses value with the price, the HYPE perpetual positions gain or lose, and the value of the perpetual positions is set against the debt first. An account passes its line when its estimated margin ratio goes above 0.95. Every other price, position and margin stays as read. HIP-3 positions and idle balances are not read, so they are not counted. On the accounts read on 18 December 2026 the estimated ratio came within 3 points of the one Hyperliquid gives for 89% of their debt. It is an estimate on part of what is borrowed, and the panel says which part: it is not a forecast.",
  },
  {
    q: "Does less HYPE supplied mean holders took it back?",
    a: "Not always. The reserve gives a total: it falls the same way when an account withdraws its HYPE, sells it, or has it taken and sold in a liquidation. The panel counts units of HYPE and not dollars, because the dollars fall with the price even when nobody moves.",
  },
  {
    q: "What are the caps?",
    a: "Hyperliquid's documentation caps what can be supplied of each token, and what can be borrowed of USDC and USDT, in total and per account. The page compares each reserve with the global cap of the documentation as read on the date it gives. When a cap is hit, accounts fall back to the behaviour they have outside portfolio margin.",
  },
  {
    q: "What does the page not show yet?",
    a: "The liquidations of borrowers and the history of the accounts, their debt and their margin ratio: Liquid Terminal does not store them yet. The rates, utilization and amounts of each reserve over time are shown, since they are kept every 4 hours.",
  },
];
