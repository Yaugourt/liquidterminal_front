"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { FILE_WINDOWS, SIZE_CLASS_KEYS, type DistributionResultBySize, type TradersDistribution } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { ShareGrid } from "../../shared/charts/ShareGrid";
import { pctText, SIZE_TEXT, WINDOW_TEXT } from "../../shared/labels";
import { CHART_HEIGHT, VALUE_NOW_NOTE, winShares } from "../model";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.resultBySize;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionResultBySize) => FILE_WINDOWS.every((window) => data.windows[window].traded === 0);
const ROWS = SIZE_CLASS_KEYS.map((key) => ({ id: key, label: SIZE_TEXT[key] }));
const COLUMNS = FILE_WINDOWS.map((window) => ({ id: window, label: WINDOW_TEXT[window] }));

/**
 * Do bigger accounts win more often: the share of the listed accounts in gain, by size and by window, the four windows
 * at once. A figure in every cell, so the same drawing serves as the table.
 */
export function WinShareGridPanel({ read }: { read: DistributionRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.resultBySize.data ?? null;
  const shares = useMemo(() => (data ? winShares(data) : null), [data]);
  const month = shares?.month;
  return (
    <Panel
      id="traders-win-share-by-size"
      title="Do bigger accounts win more often?"
      suffix="share in gain"
      capture={{ filename: "traders-win-share-by-size" }}
      figures={
        month && (
          <Figures>
            <Figure label="Under $1K, month" value={pctText(month.under1k)} sub="in gain, of those that traded" />
            <Figure label="$1M to $10M, month" size="sm" value={pctText(month["1mTo10m"])} sub="in gain" />
            <Figure label="$10M or more, month" size="sm" value={pctText(month["10mPlus"])} sub="in gain" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Over half in gain", tone: "up" }, { label: "Under half", tone: "down" }, { label: "Of the listed accounts that traded" }]} />}
      emptyLabel="No listed account traded"
      skeletonSize={6}
      reserveHeight={CHART_HEIGHT}
      {...state}
    >
      {shares && (
        <>
          <p className="pb-3 text-[12px] leading-4 text-text-secondary">{VALUE_NOW_NOTE}</p>
          <ChartFill height={CHART_HEIGHT - 28}>
            {(height) => (
              <ShareGrid
                height={height}
                rows={ROWS}
                columns={COLUMNS}
                share={(row, column) => shares[FILE_WINDOWS[column]][SIZE_CLASS_KEYS[row]]}
                text={pctText}
                missing={<NoData reason="No listed account of this size traded in this window" />}
                head="Value now"
                caption="Share of the listed accounts in gain, by their value now and by window"
              />
            )}
          </ChartFill>
        </>
      )}
    </Panel>
  );
}
