import { CONTRACT_MISMATCH, READ_QUEUED, type VaultsBlock } from "@/services/vaults";

/** Why a figure is missing, for the no-data mark. The codes come from the service; an unknown one is said plainly. */
const REASON: Record<string, string> = {
  VAULTS_COPY_STALE: "The last reading is old",
  VAULTS_LIST_FILE_OLD: "The public list of vaults has not been rewritten for more than three hours",
  VAULTS_LIST_NO_DATA: "The list of vaults is not read",
  VAULTS_HLP_NO_DATA: "HLP is not read",
  VAULTS_LEDGER_NO_DATA: "The ledger is not read",
  VAULTS_INNER_NO_DATA: "Some inner vaults are not read",
  VAULTS_ACCOUNTS_NO_DATA: "Some accounts are not read",
  VAULTS_EARN_NO_DATA: "The Earn balance is not read",
  VAULTS_READINGS_NO_DATA: "No vault is read one by one yet",
  VAULTS_READINGS_INCOMPLETE: "Some vaults are not read yet",
  VAULTS_LEDGER_CUT: "The newest rows of the ledger are not read yet",
  VAULTS_VAULT_NO_DATA: "This vault could not be read",
  [READ_QUEUED]: "The first reading of this vault is waiting for its turn",
  VAULTS_SINCE_CREATION: "The series since creation starts at a value of zero",
  VAULTS_LEDGER_30_DAYS: "The ledger is read over about 30 days",
  VAULTS_RETURN_NO_BASE: "The value was zero at the start of an interval, so a return has no base",
  VAULTS_RETURN_DISAGREES: "The gain and the return have opposite signs, so no return is given",
  VAULTS_NO_SERIES: "The vault has no point in this window",
  VAULTS_PARENT_ACCOUNT: "Since creation the parts do not add up to HLP: its own account has no figure over that time",
  [CONTRACT_MISMATCH]: "The answer has a shape this page cannot read",
};
export const reasonText = (code: string | null | undefined, otherwise = "Not read") => (code ? (REASON[code] ?? otherwise) : otherwise);

/** The reasons of a block a visitor must read in the legend. The age of a reading has its own mark in the foot. */
const SILENT = new Set(["VAULTS_COPY_STALE", "VAULTS_SINCE_CREATION", "VAULTS_LEDGER_30_DAYS", "VAULTS_PARENT_ACCOUNT", "VAULTS_NO_SERIES", "VAULTS_RETURN_NO_BASE", "VAULTS_RETURN_DISAGREES"]);
export const blockNotes = (block: VaultsBlock<unknown>): string[] => block.reasons.filter((code) => !SILENT.has(code) && REASON[code]).map((code) => REASON[code]);
