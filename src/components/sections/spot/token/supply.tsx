import type { RankBar } from "@/components/socle/RankBar";
import type { SpotTokenSupply } from "@/services/spot";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { amountText } from "../shared/labels";

/** The supplies of the token's details, as ranked bars: a maximum of 0 in the details reads "no maximum", never 0. */
export function supplyRows(data: SpotTokenSupply): Parameters<typeof RankBar>[0]["rows"] {
  const unread = <NoData reason="The details of this token are not read" />;
  const row = (id: string, label: string, amount: number | null, value?: string) => ({
    id,
    label,
    segments: amount !== null && amount > 0 && value === undefined ? [{ value: amount, tone: "hip3" as const }] : [],
    value: value ?? (amount === null ? unread : amountText(amount)),
  });
  return [
    row("max", "Maximum", data.max, data.maxSupplyNotSet === true ? "no maximum" : undefined),
    row("total", "Total", data.total),
    row("future", "Future emissions", data.futureEmissions),
  ];
}
