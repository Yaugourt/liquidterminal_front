import type { AgeKey, LeaderShares, SizeKey, TableSort, UserGains, VaultWindow } from "@/services/vaults";
import { SIZE_LABEL } from "../overview/labels";
import { WINDOW_LABEL } from "../shared/format";

export const AGE_LABEL: Record<AgeKey, string> = {
  under30d: "Under 30 days",
  "30to90d": "30 to 90 days",
  "90to180d": "90 to 180 days",
  "180to365d": "180 days to 1 year",
  "1to2y": "1 to 2 years",
  over2y: "2 years or more",
};
export const LEADER_SHARE_LABEL: Record<LeaderShares["classes"][number]["key"], string> = { under10: "Under 10%", "10to25": "10% to 25%", "25to50": "25% to 50%", "50to99": "50% to 99%", over99: "99% or more" };
export const GAIN_LABEL: Record<UserGains["floors"][number]["classes"][number]["key"], string> = {
  loss1m: "Loss of $1M or more",
  loss100k: "Loss of $100K to $1M",
  loss10k: "Loss of $10K to $100K",
  lossUnder10k: "Loss under $10K",
  none: "No gain and no loss",
  gainUnder10k: "Gain under $10K",
  gain10k: "Gain of $10K to $100K",
  gain100k: "Gain of $100K to $1M",
  gain1m: "Gain of $1M or more",
};

export const SIZE_OPTIONS = [{ value: "", label: "All values" }, ...(Object.keys(SIZE_LABEL) as SizeKey[]).map((value) => ({ value, label: SIZE_LABEL[value] }))];
export const AGE_OPTIONS = [{ value: "", label: "All ages" }, ...(Object.keys(AGE_LABEL) as AgeKey[]).map((value) => ({ value, label: AGE_LABEL[value] }))];
export const DEPOSIT_OPTIONS = [
  { value: "", label: "Deposits: any" },
  { value: "on", label: "Deposits on" },
  { value: "off", label: "Deposits off" },
];

export const sortLabel = (sort: TableSort, window: VaultWindow): string =>
  ({ value: "Value", name: "Vault", gain: `Gain, ${WINDOW_LABEL[window]}`, gainAll: "Gain since creation", return: `Return, ${WINDOW_LABEL[window]}`, netFlow: `Net flow, ${WINDOW_LABEL[window]}`, leaderShare: "Leader share", age: "Age" })[sort];

/** The sorts only a vault read one by one has a figure for. */
export const READ_ONLY_SORTS: ReadonlySet<TableSort> = new Set(["return", "netFlow", "leaderShare"]);

/** A text that starts like an address is one: the search also looks at the closed vaults, which are found by address. */
export const looksLikeAddress = (text: string) => /^0x[0-9a-f]*$/i.test(text.trim());
