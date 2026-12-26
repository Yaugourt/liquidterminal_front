import type { FaqEntry } from "@/components/socle/Faq";

const HOLDERS: FaqEntry = { q: "What do the holders count?", a: "The addresses with a spot balance on HyperCore, one value a UTC day, from a stored series. A day without a reading is hatched and never filled in." };

export const RESERVE_COIN_FAQ: readonly FaqEntry[] = [
  { q: "Why does USDC have no supply here?", a: "It has no readable supply on HyperCore: the maximum and the balance of its system account there are placeholders, and nothing on HyperEVM confirms them. USDC is counted by its reserve on HyperEVM." },
  { q: "What is the reserve?", a: "The USDC of the treasury plus the USDC of the contract linked to HyperCore, on HyperEVM. The rest of the ERC-20 supply lives on HyperEVM and is not counted." },
  { q: "Why is there no price for USDC?", a: "Every price is read in USDC: no pair prices it. The page shows the volume priced in it instead." },
  { q: "What does the reserve yield pay?", a: "The payments seen on the system interest account, each sent on to the Assistance Fund. The next date is inferred from them. The Reserve yield tab has the details." },
  { q: "Why are the holders of USDC not listed?", a: "The list has more than a million rows and is not read. Their number and its history are." },
  HOLDERS,
];
export const SUPPLY_COIN_FAQ: readonly FaqEntry[] = [
  { q: "What is the real supply?", a: "The maximum supply less what never circulated: the placeholder at the system address and, for USDE, the balance of a genesis holder. It is accepted because it matches the balance of the system address on HyperEVM, within 10 units." },
  { q: "What is free on HyperEVM?", a: "The ERC-20 total supply less what sits at the system address. It lives on HyperEVM and is not in the dollars counted." },
  { q: "What is the mid, and what is a deviation?", a: "The mid is the middle of the best bid and the best ask against USDC. The deviation is the close of each full hour against one dollar, in basis points. An hour counts from 3 trades and $1,000 traded; the hour in progress is not drawn." },
  { q: "What is a thin book?", a: "A side that holds less than $100K within 0.2% of one dollar, what the documentation asks of a quote asset. A figure with ≥ is a floor: the 20 levels read stop before the edge of the band." },
  { q: "What does the share of the top holders say?", a: "Each row gives its share of the rows shown, not of the supply. The figure above says how much of the spot balances these rows hold together." },
  HOLDERS,
];
