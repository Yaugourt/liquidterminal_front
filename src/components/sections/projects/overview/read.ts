import type { ProjectsOverview } from "@/services/projects";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Projects overview the panels share. */
export type ProjectsRead = ReadState<ProjectsOverview>;
