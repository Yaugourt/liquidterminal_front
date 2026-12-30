"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { DistributionSpread, FileWindow, TradersDistribution } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { SignedRows } from "../../shared/charts/SignedRows";
import { countText, pctText, signedUsdText, usdText, WINDOW_SHORT } from "../../shared/labels";
import { resultClassText, SPREAD_HEIGHT, WINDOW_OPTIONS } from "../model";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.spread;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionSpread) => data.windows.week.traded === 0 && data.windows.allTime.traded === 0;

/** Many small winners, or a few big ones: the dollars of each class of result, losses to the left, the classes in the order of the accounts beside it. */
export function DollarsByResultPanel({ read, window, onWindow }: { read: DistributionRead; window: FileWindow; onWindow: (window: FileWindow) => void }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const w = read.data?.spread.data?.windows[window] ?? null;
  const short = WINDOW_SHORT[window];
  const gained = w?.classes.reduce((sum, row) => sum + Math.max(0, row.sum), 0) ?? 0;
  const lost = w?.classes.reduce((sum, row) => sum + Math.min(0, row.sum), 0) ?? 0;
  const best = w?.classes[w.classes.length - 1] ?? null;
  return (
    <Panel
      id="traders-dollars-by-result"
      title="Many small winners, or a few big ones?"
      suffix={`dollars, ${short}`}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={onWindow} />}
      controlWraps
      capture={{ filename: "traders-dollars-by-result" }}
      figures={
        w && (
          <Figures>
            <Figure label={`Of the gains, by ${best ? resultClassText(best) : ""}`} value={pctText(best && gained > 0 ? best.sum / gained : null)} sub={`${countText(best?.accounts)} accounts`} />
            <Figure label={`Gains, ${short}`} size="sm" value={signedUsdText(gained)} />
            <Figure label={`Losses, ${short}`} size="sm" value={signedUsdText(lost)} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Lost by the class", tone: "down" }, { label: "Gained by the class", tone: "up" }, { label: "One scale" }]} />}
      emptyLabel="No listed account traded in this window"
      skeletonSize={8}
      reserveHeight={SPREAD_HEIGHT}
      {...state}
    >
      {w && (
        <ChartFill height={SPREAD_HEIGHT}>
          {(height) => (
            <SignedRows
              height={height}
              rowHeight={28}
              rows={w.classes.map((row, index) => ({ id: String(index), label: resultClassText(row), bars: [{ value: row.sum, className: row.sum >= 0 ? "bg-up" : "bg-down" }], value: row.kind === "zero" ? usdText(0) : signedUsdText(row.sum) }))}
              head={["Result", "", "Sum"]}
              caption={`Dollars gained and lost by class of result, ${short}`}
              tip={({ id }) => {
                const row = w.classes[Number(id)];
                return (
                  <>
                    <TipTitle>{resultClassText(row)}</TipTitle>
                    <TipLine>
                      <TipFigure label="Accounts" value={countText(row.accounts)} />
                      <TipFigure label="Together" value={signedUsdText(row.sum)} />
                      {row.accounts > 0 && <TipFigure label="Each, on average" value={signedUsdText(row.sum / row.accounts)} />}
                    </TipLine>
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
