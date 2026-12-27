import type { SpotBasisRow } from "@/services/spot";

/** What the supply basis panel and the Report write of a basis. */

export const capShown = (row: SpotBasisRow): string => (row.basis === "verified" ? "Shown" : "Not shown");
