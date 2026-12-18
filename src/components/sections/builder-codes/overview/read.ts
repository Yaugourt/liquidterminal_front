import type { BuilderCodesOverview } from "@/services/builder-codes";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Builder codes Overview the panels share. */
export type BuilderCodesRead = ReadState<BuilderCodesOverview>;
