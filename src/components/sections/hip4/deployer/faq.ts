import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the page of one HIP-4 deployer. The answers say how the page reads the registry and the markets, so
 * they say nothing a panel does not do, and they name no deployer: the same text stands under every name.
 */
export const HIP4_DEPLOYER_FAQ: readonly FaqEntry[] = [
  {
    q: "What is this page?",
    a: "The page of one deployer of outcome markets: what it runs now, how much those markets trade and lock, which addresses may act for it and the fee scale its markets write.",
  },
  {
    q: "What is a deployer?",
    a: "The address that deployed a market, written by the short name the Hyperliquid registry gives it. The name is shown as the registry gives it and says nothing about who is behind it.",
  },
  {
    q: "Why does Protocol have a page?",
    a: "Protocol stands for the markets that have no deployer in the registry: the recurring markets Hyperliquid runs itself. It is not an entry of the registry, so it has no address and no delegation.",
  },
  {
    q: "Why is there no open market here?",
    a: "A deployer stays in the registry when it has no open market. The zeros of the page are real: nothing is listed under its name at the read.",
  },
  {
    q: "What is the last price?",
    a: "The price of the last trade Liquid Terminal's feed received on the market, between 0 and 1, with its age at the read. For a question it is the price of one of its outcomes, named under the figure. It is what somebody paid, not a probability worked out by Liquid Terminal.",
  },
  {
    q: "Why are some prices a dash?",
    a: "The price comes from the trades Liquid Terminal's own feed receives, the contracts over 24 hours from Hyperliquid's count: a market can have contracts and no price yet. A price is never guessed from another market.",
  },
  {
    q: "What is a delegated address?",
    a: "An address the deployer has allowed to act for it, to register markets or to settle them. Each holds one or more permissions. They are addresses, not people, and the chain gives them no name.",
  },
  {
    q: "What does a fee scale mean?",
    a: "A value written on each outcome when it is deployed. Not written means the outcome has none. The page shows the scales as read and counts who writes them; it does not turn a scale into an amount of money.",
  },
  {
    q: "Why are the fees earned not shown?",
    a: "They are not kept per deployer and per day yet. The page needs that history before it can show a figure, and it shows none in the meantime rather than a figure taken from a sample.",
  },
  {
    q: "What if a name is not in the registry?",
    a: "The page says so and shows no figure. The Deployers tab lists every name the registry holds.",
  },
];
