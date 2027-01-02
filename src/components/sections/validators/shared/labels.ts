import { CONTRACT_MISMATCH, type ValidatorsBlock } from "@/services/validators";

export const HISTORY_NOT_STARTED = "VALIDATORS_HISTORY_NOT_STARTED";
export const WITHHELD = "VALIDATORS_WITHHELD";

/** Why a figure is missing, for the no-data mark. The codes come from the service; an unknown one is said plainly. */
const REASON: Record<string, string> = {
  VALIDATORS_COPY_STALE: "The last reading is old",
  VALIDATORS_REGISTER_NO_DATA: "The register of validators is not read",
  VALIDATORS_SUPPLY_NO_DATA: "The total supply of HYPE is not read",
  VALIDATORS_ADDRESSES_NO_DATA: "The largest stakers are not read yet",
  VALIDATORS_ADDRESSES_INCOMPLETE: "Some of the largest stakers are not read yet: nothing is added for them",
  VALIDATORS_HISTORY_CUT: "The history of an address is longer than what Hyperliquid answers: its first days are missing",
  VALIDATORS_QUEUE_DISAGREES: "For an address, the withdrawals found are not those its summary counts",
  VALIDATORS_OWN_NO_DATA: "The own stake is not read yet",
  VALIDATORS_QUEUE_NO_DATA: "The list of all withdrawals is not read",
  VALIDATORS_RANKING_NO_DATA: "The list of all stakers is not read",
  VALIDATORS_RANKING_DISAGREES: "The list of all stakers does not add up to the register",
  [HISTORY_NOT_STARTED]: "No earlier day of the register is kept yet",
  VALIDATORS_HISTORY_NO_DATA: "The daily readings of the register are not read",
  VALIDATORS_QUEUE_HISTORY_OFF: "Our daily record of the queue is switched off",
  VALIDATORS_EARLIER_DAYS_NO_DATA: "The days before our first reading could not be read: the chart starts later than it could",
  VALIDATORS_JAILED: "Jailed: outside the active group",
  VALIDATORS_INACTIVE: "Inactive: outside the active group",
  VALIDATORS_ZERO_COMMISSION: "It takes no commission",
  VALIDATORS_NO_COMMISSION_LINE: "No commission was paid to it in the 30 days",
  VALIDATORS_NOT_IN_EARLIER_REGISTER: "It was not in the earlier register",
  [WITHHELD]: "Its own words are withheld with its name",
  VALIDATORS_NO_DESCRIPTION: "It gives no description",
  VALIDATORS_NO_ALL_ADDRESS_EVENTS: "No source gives the events of every address",
  VALIDATORS_NO_DELEGATOR_INDEX: "No source lists every delegator of a validator",
  VALIDATORS_DAILY_ONLY: "The register is kept once a day",
  [CONTRACT_MISMATCH]: "The answer has a shape this page cannot read",
};
export const reasonText = (code: string | null | undefined, otherwise = "Not read") => (code ? (REASON[code] ?? otherwise) : otherwise);

/** The reasons of a block a visitor must read in the legend. The age of a reading has its own mark in the foot, and a figure that does not exist says why in its place. */
const SILENT = new Set(["VALIDATORS_COPY_STALE", HISTORY_NOT_STARTED, "VALIDATORS_JAILED", "VALIDATORS_INACTIVE", "VALIDATORS_ZERO_COMMISSION", "VALIDATORS_NO_DESCRIPTION", "VALIDATORS_NOT_IN_EARLIER_REGISTER", "VALIDATORS_NO_COMMISSION_LINE"]);
export const blockNotes = (block: ValidatorsBlock<unknown>): string[] => block.reasons.filter((code) => !SILENT.has(code) && REASON[code]).map((code) => REASON[code]);

/** A block that is empty for good reason: its history has not started, or its words are withheld. No Retry would help. */
export const isQuiet = (block: ValidatorsBlock<unknown> | null): boolean => block !== null && block.data === null && block.reasons.some((code) => code === HISTORY_NOT_STARTED || code === WITHHELD);
