"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { BarCell } from "@/components/socle/RankBar";
import type { DistributionSpread, DistributionSpreadClass, FileWindow, TradersDistribution } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { SignedRows, type SignedRow } from "../../shared/charts/SignedRows";
import { BAR_FLOOR, countText, pctText, signedUsdText, usdText, WINDOW_SHORT } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { resultClassText, SPREAD_HEIGHT, WINDOW_OPTIONS } from "../model";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.spread;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionSpread) => data.windows.week.traded === 0 && data.windows.allTime.traded === 0;

const TONE = { loss: "down", zero: "muted", gain: "up" } as const;
const BAR = { loss: "bg-down", zero: "bg-border-strong", gain: "bg-up" } as const;

/**
 * The results of the listed accounts that traded, in classes of dollars from the largest loss to the largest gain (a
 * result of exactly zero apart): how many accounts fall in each. In Tables, the dollars they add up to stand beside. One
 * scale a measure, its largest class; a class under half a percent of it is written and not drawn.
 */
export function SpreadPanel({ read, window, onWindow }: { read: DistributionRead; window: FileWindow; onWindow: (window: FileWindow) => void }) {
  const form = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.spread.data ?? null;
  const w = data?.windows[window] ?? null;
  const short = WINDOW_SHORT[window];
  const most = w ? Math.max(0, ...w.classes.map((c) => c.accounts)) : 0;
  const mostDollars = w ? Math.max(0, ...w.classes.map((c) => Math.abs(c.sum))) : 0;
  const segments = (c: DistributionSpreadClass, value: number, max: number) => (max > 0 && value / max >= BAR_FLOOR ? [{ value, tone: TONE[c.kind] }] : []);
  const share = (c: DistributionSpreadClass) => pctText(w && w.traded > 0 ? c.accounts / w.traded : null);
  const rows: SignedRow[] = (w?.classes ?? []).map((c, i) => ({ id: `${i}`, label: resultClassText(c), bars: [{ value: most > 0 && c.accounts / most >= BAR_FLOOR ? c.accounts : 0, className: BAR[c.kind] }], value: countText(c.accounts), share: share(c) }));
  const columns: DataTableColumn<DistributionSpreadClass>[] = [
    { id: "class", header: "Result", width: "minmax(104px,1fr)", cell: resultClassText },
    { id: "accounts", header: "Accounts", width: "72px", numeric: true, cell: (c) => countText(c.accounts) },
    { id: "accountsBar", header: "Accounts, drawn", headerHidden: true, width: "minmax(64px,1.6fr)", cell: (c) => <BarCell segments={segments(c, c.accounts, most)} max={most || 1} /> },
    { id: "share", header: "Share", width: "60px", numeric: true, cell: share },
    { id: "sum", header: "Together", width: "84px", numeric: true, cell: (c) => (c.kind === "zero" ? usdText(0) : signedUsdText(c.sum)) },
    { id: "sumBar", header: "Dollars, drawn", headerHidden: true, width: "minmax(64px,1.6fr)", cell: (c) => <BarCell segments={segments(c, Math.abs(c.sum), mostDollars)} max={mostDollars || 1} /> },
    { id: "average", header: "Each, on average", width: "112px", numeric: true, cell: (c) => (c.accounts === 0 ? <NoData reason="No account in this class" /> : c.kind === "zero" ? usdText(0) : signedUsdText(c.sum / c.accounts)) },
  ];

  return (
    <Panel
      id="traders-distribution-spread"
      title={form === "chart" ? "How much do most accounts win or lose?" : "Results spread"}
      suffix={form === "chart" ? `accounts, ${short}` : `accounts that traded, ${short}`}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={onWindow} />}
      controlWraps
      capture={{ filename: "traders-results-spread" }}
      figures={
        w &&
        data && (
          <Figures>
            <Figure label={`Median result, ${short}`} value={w.median === null ? <NoData reason="No listed account traded in this window" /> : signedUsdText(w.median)} sub={`of ${countText(w.traded)} that traded`} />
            <Figure label={`Within $${countText(data.nearZeroUsd)} of zero`} size="sm" value={pctText(w.traded > 0 ? w.nearZero / w.traded : null)} sub={`${countText(w.nearZero)} accounts`} />
            <Figure label="Exactly $0" size="sm" value={countText(w.atZero)} sub="traded, no result" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Loss", tone: "down" }, { label: "Zero", tone: "muted" }, { label: "Gain", tone: "up" }, { label: "Classes by their bounds in dollars" }]} />}
      door={{ label: "Activity", href: "/traders/activity" }}
      emptyLabel="No listed account traded in this window"
      skeletonSize={8}
      {...state}
    >
      {w && (
        <Twin
          form={form}
          chart={
            <ChartFill height={SPREAD_HEIGHT}>
              {(height) => (
                <SignedRows caption={`Listed accounts that traded, ${short}, by class of result`} rows={rows} head={["Result", "", "Accounts", "Share"]} height={height} rowHeight={28} tallest={40} valueWidth={64} />
              )}
            </ChartFill>
          }
          table={<DataTable caption={`Listed accounts that traded, ${short}, and their dollars, by class of result`} columns={columns} rows={w.classes} rowId={resultClassText} rowHeight={28} phoneColumns={["class", "accounts", "sum"]} captureRows={w.classes.length} className="[[data-capture-frame]_&_:has(>[role=table])]:!overflow-visible [[data-capture-frame]_&_[role=table]]:![--rh:15px]" />}
        />
      )}
    </Panel>
  );
}
