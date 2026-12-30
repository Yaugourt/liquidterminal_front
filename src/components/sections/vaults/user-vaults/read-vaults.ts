import type { UserVaultTable, UserVaultsQuery } from "@/services/vaults";
import { DAY_MS } from "../shared/format";

/** Every vault read one by one, the largest first, with its 30 days: what the two drawings with a dot per vault ask for, whatever the filters of the table. */
export const READ_VAULTS_QUERY: UserVaultsQuery = { window: "month", sort: "value", order: "desc", page: 1, limit: 100, q: "", size: null, age: null, deposits: null, read: true, closed: false, leader: null };

export interface ReadVault {
  address: string;
  name: string;
  valueUsd: number;
  gainUsd: number | null;
  return: number | null;
  leaderShare: number;
  ageDays: number;
}
/** The vaults of a table that were read one by one, with their age at the reading. */
export const readVaults = (table: UserVaultTable, readAt: number): ReadVault[] =>
  table.rows.flatMap(({ address, name, valueUsd, gainUsd, createdAt, reading }) => (reading ? [{ address, name, valueUsd, gainUsd, return: reading.return, leaderShare: reading.leaderShare, ageDays: Math.max(0, readAt - createdAt) / DAY_MS }] : []));
