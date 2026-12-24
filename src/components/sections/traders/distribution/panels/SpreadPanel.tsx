"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { RankBar, type RankRow } from "@/components/socle/RankBar";
import type { DistributionSpread, DistributionSpreadClass, FileWindow, TradersDistribution } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BAR_FLOOR, countText, pctText, signedUsdText, usdText, WINDOW_SHORT } from "../../shared/labels";
import { resultClassText, WINDOW_OPTIONS } from "../model";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.spread;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionSpread) => data.windows.week.traded === 0 && data.windows.allTime.traded === 0;

type Measure = "accounts" | "dollars";
const MEASURES: ReadonlyArray<{ value: Measure; label: string }> = [
  { value: "accounts", label: "Accounts" },
  { value: "dollars", label: "Dollars" },
];
const TONE = { loss: "down", zero: "muted", gain: "up" } as const;

/**
 * The results of the listed accounts that traded, in classes of dollars from the largest loss to the largest gain (a
 * result of exactly zero apart): how many accounts fall in each, or how many dollars they add up to. One scale, the
 * largest class; a class under half a percent of it is written and not drawn.
 */
export function SpreadPanel({ read, window, onWindow }: { read: DistributionRead; window: FileWindow; onWindow: (window: FileWindow) => void }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const [measure, setMeasure] = useState<Measure>("accounts");
  const data = read.data?.spread.data ?? null;
  const w = data?.windows[window] ?? null;
  const short = WINDOW_SHORT[window];
  const size = (c: DistributionSpreadClass) => (measure === "accounts" ? c.accounts : Math.abs(c.sum));
  const max = w ? Math.max(0, ...w.classes.map(size)) : 0;
  const rows: RankRow[] = (w?.classes ?? []).map((c, i) => ({
    id: `${i}`,
    label: resultClassText(c),
    segments: max > 0 && size(c) / max >= BAR_FLOOR ? [{ value: size(c), tone: TONE[c.kind] }] : [],
    value: measure === "accounts" ? countText(c.accounts) : c.kind === "zero" ? usdText(0) : signedUsdText(c.sum),
    share: measure === "accounts" ? pctText(w && w.traded > 0 ? c.accounts / w.traded : null) : undefined,
  }));

  return (
    <Panel
      id="traders-distribution-spread"
      title="Results spread"
      suffix={`accounts that traded, ${short}`}
      control={
        <>
          <PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={onWindow} />
          <PanelSegment label="Measure" options={MEASURES} value={measure} onChange={setMeasure} />
        </>
      }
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
        <RankBar
          caption={`Results of the listed accounts that traded, ${short}, by class`}
          rows={rows}
          max={max || 1}
          head={measure === "accounts" ? ["Result", "", "Accounts", "Share"] : ["Result", "", "Sum"]}
          rowHeight={28}
        />
      )}
    </Panel>
  );
}
