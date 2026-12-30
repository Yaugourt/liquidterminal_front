import type { PanelStatus } from "@/components/socle/panel-state";
import { HIP4_MARKET_REASON } from "@/services/hip4";
import type { useSharedCandles } from "./candles-read";
import { MIN_TRADED_HOURS } from "./charts-model";

/**
 * The state of a chart drawn from the shared read of the hourly trades, and the line it says when there is nothing to
 * draw. `enough` is whether the hours it draws hold the least trades a chart needs; `period` names those hours.
 */
export function candlesState(read: ReturnType<typeof useSharedCandles>[1], enough: boolean, period: string): { status: PanelStatus; emptyLabel: string } {
  const block = read.data?.known === true ? read.data.answer.candles : null;
  const rows = block?.data?.rows ?? null;
  const reasons = block?.reasons ?? [];

  let status: PanelStatus = "ready";
  if (read.isLoading) status = "loading";
  else if (read.error || reasons.includes(HIP4_MARKET_REASON.candlesFailed)) status = rows ? "stale" : "error";
  else if (read.data?.known === false) status = "empty";
  else if (rows && (block?.status === "stale" || read.isStale)) status = "stale";
  else if (rows && block?.status === "partial") status = "partial";
  else if (!rows || !enough) status = "empty";
  if (rows && !enough && status !== "loading") status = "empty";

  const emptyLabel =
    read.data?.known === false
      ? "This market does not list this outcome any more"
      : reasons.includes(HIP4_MARKET_REASON.candlesSettled)
        ? "This outcome has settled: its history is not served"
        : rows
          ? `Under ${MIN_TRADED_HOURS} hours with a trade in ${period}`
          : "The trades are not read yet";

  return { status, emptyLabel };
}
