import type { DirectoryEarner, DirectoryList } from "@/services/projects";

/* The rows the two charts of the Directory draw, picked from the whole filtered list and not from its page. */

/** The rows with a TVL. */
export const holders = (list: DirectoryList) => list.figures ?? [];

/** The rows with fees, a TVL or not: the ones the Overview counts. An older back gives those with a TVL alone. */
export const earners = (list: DirectoryList): DirectoryEarner[] =>
  list.earners ?? holders(list).flatMap((row) => (row.fees24h !== null && row.fees24h > 0 ? [{ ...row, fees24h: row.fees24h }] : [])).sort((a, b) => b.fees24h - a.fees24h);
