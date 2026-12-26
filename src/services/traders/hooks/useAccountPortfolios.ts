import { useCallback, useMemo } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPortfolios, type AccountPortfolio } from "../portfolio";

/** The `portfolio` of a few accounts, read once when mounted and when the accounts change; no timer, no retry. */
export function useAccountPortfolios(addresses: readonly string[]) {
  const key = addresses.join(",");
  const stable = useMemo(() => (key === "" ? [] : key.split(",")), [key]);
  const fetchFn = useCallback(() => fetchPortfolios(stable), [stable]);
  return useDataFetching<AccountPortfolio[]>({ fetchFn, refreshInterval: 0, dependencies: [key], maxRetries: 0 });
}
