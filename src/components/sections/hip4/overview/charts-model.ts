import type { Hip4CategoryRow } from "@/services/hip4";
import { listedTraded, type ListedTraded } from "../shared/listed-traded";

/** The open markets against the contracts traded, by category. The categories split the open markets: their sum is all of them. */
export const listedByCategory = (rows: readonly Hip4CategoryRow[]): ListedTraded =>
  listedTraded(rows.map((row) => ({ id: row.category, markets: row.marketsOpen, contracts: row.contracts24h, contractsShare: row.shareOfContracts })));
