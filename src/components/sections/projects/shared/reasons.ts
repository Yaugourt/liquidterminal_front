import { PROJECTS_REASON } from "@/services/projects/types";

/* A block says in its reasons which input was not read. What is made from that input is not 0 and not "none": it is not there. */

type Said = { reasons: readonly string[] } | undefined;

/** The third-party index was not read. */
export const indexNotRead = (block: Said) => block?.reasons.includes(PROJECTS_REASON.indexUnavailable) ?? false;

/** HYPE's daily closes were not read: nothing counted in HYPE can be given. */
export const hypeNotRead = (block: Said) => block?.reasons.includes(PROJECTS_REASON.historyNoHype) ?? false;
