import type { Hip4DeployerPage } from "@/services/hip4";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of one deployer the panels share: its page, whether it is old, whether it failed, and the retry. */
export type Hip4DeployerPageRead = ReadState<Hip4DeployerPage>;
