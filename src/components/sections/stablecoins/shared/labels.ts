import { CONTRACT_MISMATCH, FLOWS_READING, type StableBlock } from "@/services/stable";

/** Why a figure is missing, for the no-data mark. The codes come from the service; an unknown one is said plainly. */
const REASON: Record<string, string> = {
  STABLE_COPY_STALE: "The last reading is old",
  STABLE_LIST_NO_DATA: "The list of spot tokens is not read",
  STABLE_SUPPLY_NO_DATA: "The supplies on HyperEVM are not read",
  STABLE_MAX_SUPPLY_NO_DATA: "The maximum supply is not read yet",
  STABLE_SPOT_BALANCES_NO_DATA: "The spot balances are not read",
  STABLE_BOOKS_NO_DATA: "The order books are not read",
  STABLE_CANDLES_NO_DATA: "The hourly candles are not read",
  STABLE_FLOWS_NO_DATA: "The credits are not read",
  STABLE_FLOWS_HISTORY_OFF: "Our hourly record of the flows is switched off",
  [FLOWS_READING]: "The 24 hours are being read, page after page",
  STABLE_LEDGER_NO_DATA: "The ledger of the interest account is not read",
  STABLE_MINTS_NO_DATA: "The mints and burns are not read",
  STABLE_HIP3_NO_DATA: "The HIP-3 DEXs are not read",
  STABLE_HOLDERS_NO_DATA: "The lists of holders are not read",
  STABLE_RESERVE_DAYS_NO_DATA: "The daily record of the reserve is not read",
  STABLE_PROOF_DIFFERS: "The two readings of the supply differ by more than the tolerance",
  STABLE_PLACEHOLDER_MAXIMUM: "No limit declared: the number given is the largest the field holds",
  STABLE_PLACEHOLDER_BALANCE: "This balance never circulated",
  STABLE_CORE_SUPPLY_NOT_READABLE: "No rule gives the supply of USDC on HyperCore",
  STABLE_LINKED_NOT_CHECKED: "Linked to HyperEVM, its supply is not checked",
  STABLE_NOT_LINKED: "Not linked to HyperEVM: no rule gives it",
  STABLE_PROOF_NOT_FOR_USDC: "The proof by the system address does not exist for USDC",
  STABLE_UNIT_OF_QUOTE: "Every price is read in USDC: no pair prices it",
  STABLE_NO_USDC_PAIR: "No pair against USDC",
  STABLE_NOT_A_DOLLAR_PRICE: "Its pair is too thin to be written as a dollar price",
  STABLE_WIDE_SPREAD: "The bid and the ask are 100 bp or more apart: no mid",
  STABLE_BOOK_ONE_SIDED: "The book has one side only",
  STABLE_BOOK_TOO_SHORT: "The 20 levels read cannot take this order",
  STABLE_NOT_SAME_MOMENT: "The reserve and the spot balances were not read at the same moment",
  STABLE_SPOT_OVER_RESERVE: "The spot balances read more than the reserve of the same moment",
  STABLE_WITHDRAWALS_NOT_FOLLOWED: "Sends to the system address are seen, not where their USDC goes on HyperEVM",
  STABLE_OTHER_ROUTES_NOT_READ: "The legacy Arbitrum bridge is not read, so the net is the one of this route, not of HyperCore as a whole",
  STABLE_MINTS_RECENT_BLOCKS_ONLY: "The public node serves recent blocks only, so a whole day of mints and burns cannot be read",
  STABLE_WINDOW_NOT_STORED: "This window needs a stored series",
  STABLE_HOLDERS_LIST_NOT_READ: "The list of USDC holders is not read",
  STABLE_ALIGNED_NOT_READABLE: "No source says which stablecoins are aligned",
  STABLE_RATE_NOT_ENOUGH_DAYS: "Too few daily readings of the reserve inside the interval",
  STABLE_RESERVE_DAYS_NONE_YET: "No day of the reserve is recorded yet",
  [CONTRACT_MISMATCH]: "The answer has a shape this page cannot read",
};
export const reasonText = (code: string | null | undefined, otherwise = "Not read") => (code ? (REASON[code] ?? otherwise) : otherwise);

/** The reasons of a block a visitor must read in the legend. The age of a reading has its own mark in the foot. */
const SILENT = new Set(["STABLE_COPY_STALE", "STABLE_RESERVE_DAYS_NONE_YET", "STABLE_RATE_NOT_ENOUGH_DAYS", "STABLE_NOT_SAME_MOMENT"]);
export const blockNotes = (block: StableBlock<unknown>): string[] => block.reasons.filter((code) => !SILENT.has(code) && REASON[code]).map((code) => REASON[code]);
