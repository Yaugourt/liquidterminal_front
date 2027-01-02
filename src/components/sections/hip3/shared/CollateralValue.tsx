import type { Hip3Collateral } from "@/services/hip3";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { collateralText, RETIRED_COLLATERAL_REASON } from "./labels";

/**
 * The collateral of a DEX in a cell or a fact: its symbol, its token number with a tip when the symbol is not known, and the
 * no-data mark with its reason when it is not read or when it is a stablecoin that is no longer issued.
 */
export function CollateralValue({ collateral, notRead = "The collateral of this DEX is not read" }: { collateral: Hip3Collateral | null; notRead?: string }) {
  if (collateral === null) return <NoData reason={notRead} />;
  const { text, known, retired } = collateralText(collateral);
  if (retired) return <NoData reason={RETIRED_COLLATERAL_REASON} />;
  return known ? <>{text}</> : <span title="The name of this collateral token is not read">{text}</span>;
}
