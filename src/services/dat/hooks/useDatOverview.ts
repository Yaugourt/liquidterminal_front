import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchDatOverview } from "../api";

/** The one read of the DAT page (docs/DATA_BUDGET.md FR-260): only the price moves. A failed refresh keeps the last answer. */
export const useDatOverview = () => useDataFetching({ fetchFn: fetchDatOverview, dependencies: [], refreshInterval: 60_000, maxRetries: 0 });
