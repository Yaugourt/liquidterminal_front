"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { ExposurePositions, TradersExposure } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { SignedRows } from "../../shared/charts/SignedRows";
import { countText, signedUsdText } from "../../shared/labels";
import { LIST_HEIGHT, marketResults } from "../model";
import type { ExposureRead } from "../read";

const pick = (answer: TradersExposure) => answer.positions;
const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const isEmpty = (data: ExposurePositions) => data.rows.every((row) => row.unrealizedPnl === null);
const OTHERS = "others";

/** Which markets make or lose them money right now: the unrealized result of the open positions, by market, the best and the worst, and the others as one line. */
export function MarketResultsPanel({ read }: { read: ExposureRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const positions = read.data?.positions.data ?? null;
  const results = useMemo(() => (positions ? marketResults(positions.rows) : null), [positions]);
  const lines = results ? [...results.best.map((row) => ({ ...row, id: row.coin })), ...(results.others.markets > 0 ? [{ id: OTHERS, coin: `${results.others.markets} others`, positions: 0, result: results.others.result }] : []), ...results.worst.map((row) => ({ ...row, id: row.coin }))] : [];
  const [best, worst] = [results?.best[0], results?.worst[results.worst.length - 1]];
  const total = lines.reduce((sum, row) => sum + row.result, 0);

  return (
    <Panel
      id="traders-market-results"
      title="Which markets make or lose them money?"
      suffix="now"
      capture={{ filename: "traders-market-results" }}
      figures={
        results && (
          <Figures>
            <Figure label="Unrealized, all markets" value={signedUsdText(total)} tone={total > 0 ? "up" : total < 0 ? "down" : "neutral"} />
            {best && <Figure label="Best market" size="sm" value={signedUsdText(best.result)} sub={`${best.coin}, ${countText(best.positions)} positions`} />}
            {worst && <Figure label="Worst market" size="sm" value={signedUsdText(worst.result)} sub={`${worst.coin}, ${countText(worst.positions)} positions`} />}
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "In profit", tone: "up" }, { label: "In loss", tone: "down" }, { label: "Since each entry, before funding: not a result of the day" }]} />}
      emptyLabel="No position is open"
      skeletonSize={10}
      reserveHeight={LIST_HEIGHT}
      {...state}
    >
      {lines.length > 0 && (
        <ChartFill height={LIST_HEIGHT}>
          {(height) => (
            <SignedRows
              height={height}
              rowHeight={28}
              rows={lines.map((row) => ({ id: row.id, label: <span className={row.id === OTHERS ? "text-text-secondary" : "mono"}>{row.coin}</span>, bars: [{ value: row.result, className: row.result >= 0 ? "bg-up" : "bg-down" }], value: signedUsdText(row.result) }))}
              head={["Market", "", "Unrealized"]}
              caption="Unrealized result of the read positions, by market"
              tip={({ id }) => {
                const row = lines.find((line) => line.id === id);
                return row ? (
                  <>
                    <TipTitle>{row.coin}</TipTitle>
                    <TipLine>
                      <TipFigure label="Unrealized" value={signedUsdText(row.result)} tone={row.result >= 0 ? "up" : "down"} />
                      {row.positions > 0 && <TipFigure label="Positions" value={countText(row.positions)} />}
                    </TipLine>
                  </>
                ) : null;
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
