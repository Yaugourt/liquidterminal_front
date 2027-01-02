import type { UserGains } from "@/services/vaults";
import { countText, plural, usdText } from "../shared/format";

/** The pure figures of the gains since creation: what the panel, its summary and the Report count, with no React in it. */

export type GainFloor = UserGains["floors"][number];

/**
 * All open vaults: what the panel, its summary and the Report open on. A floor keeps the vaults that still hold that
 * much, so it leaves out most of those that lost: a page that opened on one would make the vaults look better than they did.
 */
export const DEFAULT_FLOOR_USD = 0;

/** The choices, from every open vault to the largest. */
export const floorsOf = (gains: UserGains): GainFloor[] => [...gains.floors].sort((a, b) => a.floorUsd - b.floorUsd);
/** The vaults of a floor; without that floor in the answer, the widest choice it has. */
export const floorAt = (gains: UserGains | null, floorUsd = DEFAULT_FLOOR_USD): GainFloor | null => {
  const floors = gains ? floorsOf(gains) : [];
  return floors.find((floor) => floor.floorUsd === floorUsd) ?? floors[0] ?? null;
};

/** "$10K or more": a floor is round, so its decimal says nothing. */
export const orMore = (usd: number) => `${usdText(usd).replace(/\.0+(?=[KM])/, "")} or more`;

/** Who is counted and who is not, in sentences. `closed`: the closed vaults of the same list, null when the answer does not give them. */
export function gainScope(gains: UserGains, floor: GainFloor, closed: number | null): string[] {
  const worth = floor.floorUsd > 0 ? ` worth ${orMore(floor.floorUsd)} now` : "";
  const counted = `Counted: the ${plural(floor.vaults, "open vault")}${worth}. ${closed === null ? "Closed vaults are not counted" : `The ${plural(closed, "closed one")} ${closed === 1 ? "is" : "are"} not`}`;
  const all = floorAt(gains);
  if (!all || floor.floorUsd <= all.floorUsd) return [counted];
  return [counted, `Left out too: ${plural(all.vaults - floor.vaults, "open vault")} worth less, ${countText(all.lost.vaults - floor.lost.vaults)} of which lost`];
}
