import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the HIP-4 Deployers tab. The answers say how the page reads the registry, so they say nothing a panel
 * does not do. A deployer is a registry name and an address: no identity, no brand, no judgement.
 */
export const HIP4_DEPLOYERS_FAQ: readonly FaqEntry[] = [
  {
    q: "What is a deployer?",
    a: "The deployer of a market is the address that deployed it, written by the short name the Hyperliquid registry gives it. The name is shown as the registry gives it and says nothing about who is behind it.",
  },
  {
    q: "Why is Protocol in the list if it is not a deployer?",
    a: "Protocol stands for the markets that have no deployer in the registry: the recurring markets Hyperliquid runs itself. It has a row because leaving it out would hide part of the section, and it has no address and no delegation.",
  },
  {
    q: "Where does the list of deployers come from?",
    a: "From the registry Hyperliquid keeps of the accounts that may deploy outcome markets: an address and a short name, with the addresses that hold a permission for it. A deployer with no open market is still in it.",
  },
  {
    q: "Does a name say who is behind a deployer?",
    a: "No. The name is a short label kept by the registry. The page shows it as written and adds nothing: no logo, no description, no judgement.",
  },
  {
    q: "What is a delegated address?",
    a: "An address a deployer has allowed to act for it, to register markets or to settle them. Each holds one or more permissions. They are addresses, not people, and the chain gives them no name.",
  },
  {
    q: "What does a fee scale mean?",
    a: "A value written on each outcome when it is deployed. Not written means the outcome has none. The page shows the scales as read and counts who writes them; it does not turn a scale into an amount of money.",
  },
  {
    q: "Why are the fees earned by deployers not shown?",
    a: "They are not kept per deployer and per day yet. The page needs that history before it can show a figure, and it shows none in the meantime rather than a figure taken from a sample.",
  },
  {
    q: "Are contracts and collateral the same?",
    a: "No. A contract is one share of an outcome, collateral is in USDC and is Liquid Terminal's own method. Neither is added to the other.",
  },
  {
    q: "Does the page rank deployers?",
    a: "No. It says who deploys the markets and how much of the section each one holds. A sort is by a measure you can name, and no deployer is highlighted or judged.",
  },
];
