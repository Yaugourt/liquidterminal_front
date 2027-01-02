import type { PriorityFeesOverview } from "@/services/priority-fees";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Priority fees overview the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type PfRead = ReadState<PriorityFeesOverview>;

/** The window the glance and the payers show: both are in the answer, the switch reads nothing. */
export type PfWindowKey = "24h" | "7d";
export const WINDOW_OPTIONS = [
  { value: "24h" as const, label: "24h" },
  { value: "7d" as const, label: "7d" },
];
