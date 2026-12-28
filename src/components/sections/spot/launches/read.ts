import type { SpotLaunches } from "@/services/spot";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Launches tab the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type SpotLaunchesRead = ReadState<SpotLaunches>;
