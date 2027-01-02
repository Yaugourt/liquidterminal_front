import type { FaqEntry } from "@/components/socle/Faq";

export const SUPPLY_FAQ: readonly FaqEntry[] = [
  { q: "What is a real supply?", a: "For a stablecoin linked to HyperEVM: its maximum supply, less the placeholder held at its system address, less any balance parked at a genesis holder. It is accepted only when it matches the balance of that system address on HyperEVM, within 10 units. USDT0 and USDE are read this way." },
  { q: "Why is the supply of USDC not readable?", a: "The rule does not hold for it: the maximum and the balance of its system account on HyperCore are placeholders, and nothing on HyperEVM confirms them. USDC is counted by its reserve on HyperEVM." },
  { q: "Why is USDE not at 100 billion?", a: "That is its declared maximum. Almost all of it sits at one genesis holder and at its system address, and never circulated. These amounts are placeholders: the page neither shows nor sums them. What is left is the real supply." },
  { q: "What is free on HyperEVM?", a: "The ERC-20 total supply less what sits at the system address; for USDC, less the reserve. It lives on HyperEVM and is not in the dollars counted, which are the ones of HyperCore." },
  { q: "Why is the real supply not set against the spot balances?", a: "They are two different readings: the spot balances are a stored series of what accounts hold in spot, the real supply is what exists on HyperCore. The cause of the difference is not established, so no share is derived from it." },
  { q: "How is the peak of the spot balances found?", a: "It is the highest UTC day of the window, on the daily values, whatever the width of the screen. A day without a reading is hatched and counted, never filled in." },
  { q: "What does the share of the top holders say?", a: "Each row gives its share of the rows shown, not of the supply and not of all the holders. The figure above the table says how much of the spot balances these rows hold together. The system address and a genesis holder are set aside: what they hold is not supply." },
  { q: "Is a mint a deposit?", a: "No. USDC created on HyperEVM can stay there. The page shows only the blocks really read, about 15 minutes, and derives no net and no figure a day from them." },
  { q: "Which stablecoins are left out, and why?", a: "There is no official list: the page takes the listed tokens that present themselves as dollars. Some are linked to HyperEVM but their supply was not checked there; the others are not linked, so no rule gives their supply." },
];
