"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { LeaderboardTable, TradersLeaderboard } from "@/services/traders";
import { DotChart } from "../../../hype/shared/DotChart";
import { Key } from "../../../hype/shared/ink";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { logAxis, ratioRules } from "../../shared/axes";
import { countText, pctSignedText, pctText, signedUsdText, usdText, WINDOW_SHORT } from "../../shared/labels";
import { resultDots, SORT_TEXT, type Against } from "../model";
import type { LeaderboardRead } from "../read";

const pick = (answer: TradersLeaderboard) => answer.table;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
const isEmpty = (data: LeaderboardTable) => data.rows.length === 0;
const HEIGHT = 280;

const WORDS: Record<Against, { id: string; title: string; axis: string; of: string; ratios: readonly number[] }> = {
  volume: { id: "traders-result-volume", title: "Did they win by trading more?", axis: "Volume", of: "of the volume", ratios: [0.0001, 0.001, 0.01, 0.1, 1] },
  account: { id: "traders-result-account", title: "Big account, or good trading?", axis: "Account value now", of: "of the account", ratios: [0.001, 0.01, 0.1, 1, 10] },
};

/** The middle of a list, for the figures of the head. */
const middle = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length === 0 ? null : sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/**
 * The rows of the table as dots: the result up, what it is set against across, on scales of equal ratios. A dashed line
 * joins equal shares, so two accounts on it did as well for their size. Gains and losses are told apart by colour,
 * since a loss has no place on such a scale: only its size is drawn.
 */
export function ResultDotsPanel({ read, against }: { read: LeaderboardRead; against: Against }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const table = read.data?.table.data ?? null;
  const words = WORDS[against];
  const drawing = useMemo(() => {
    if (!table) return null;
    const { dots, left } = resultDots(table.rows, against);
    if (dots.length === 0) return { dots, left, chart: null };
    const [gains, losses] = [dots.filter((dot) => dot.gain).length, dots.filter((dot) => !dot.gain).length];
    const x = logAxis(dots.map((dot) => dot.x), usdText, WORDS[against].axis);
    const y = logAxis(dots.map((dot) => dot.size), usdText, losses === 0 ? "Gain" : gains === 0 ? "Loss" : "Gain or loss");
    const rules = ratioRules(x, y, WORDS[against].ratios.map((ratio) => ({ ratio, text: `${pctText(ratio).replace(".0%", "%")}` })));
    return { dots, left, gains, losses, chart: { x, y, rules, dots: dots.map((dot) => ({ id: dot.row.address, x: dot.x, y: dot.size, ink: dot.gain ? ("blue" as const) : ("amber" as const) })) } };
  }, [table, against]);
  const share = drawing ? middle(drawing.dots.map((dot) => dot.size / dot.x)) : null;
  const w = table ? WINDOW_SHORT[table.window] : "";

  return (
    <Panel
      id={words.id}
      title={words.title}
      suffix={table ? `${SORT_TEXT[table.sort].toLowerCase()}, ${w}` : undefined}
      capture={{ filename: words.id }}
      figures={
        share !== null && (
          <Figures>
            <Figure label={`Median result, ${words.of}`} value={pctText(share)} sub={`${countText(drawing?.dots.length)} accounts of the table`} />
            <Figure label={`Median ${words.axis.toLowerCase()}`} size="sm" value={usdText(middle(drawing!.dots.map((dot) => dot.x)))} sub={against === "volume" ? `traded, ${w}` : "in the ranking file"} />
          </Figures>
        )
      }
      legend={
        <>
          {(drawing?.gains ?? 0) > 0 && <Key ink="blue">Gain</Key>}
          {(drawing?.losses ?? 0) > 0 && <Key ink="amber">Loss, by its size</Key>}
          <Key>{`Dashed: the same share ${words.of}. Equal steps are equal ratios`}</Key>
          {drawing !== null && drawing.left > 0 && <Key>{`${countText(drawing.left)} without ${against === "volume" ? "volume" : "an account value"}, left out`}</Key>}
        </>
      }
      emptyLabel="No account in this choice"
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {drawing &&
        (drawing.chart ? (
          <ChartFill height={HEIGHT}>
            {(height) => (
              <DotChart
                {...drawing.chart!}
                height={height}
                radius={4.5}
                label={`Result of the accounts of the table against their ${words.axis.toLowerCase()}, ${w}`}
                describe={(index) => `${truncateAddress(drawing.dots[index].row.address)}: ${signedUsdText(drawing.dots[index].row.result)}, ${words.axis.toLowerCase()} ${usdText(drawing.dots[index].x)}`}
                tip={(index) => {
                  const { row, x } = drawing.dots[index];
                  return (
                    <>
                      <TipTitle>{`${row.rank}. ${row.name ?? truncateAddress(row.address)}`}</TipTitle>
                      <TipLine>
                        <TipFigure label="Result" value={signedUsdText(row.result)} tone={row.result >= 0 ? "up" : "down"} />
                        <TipFigure label={against === "volume" ? "Volume" : "Account"} value={usdText(x)} />
                        <TipFigure label={`Result ${words.of}`} value={pctSignedText(row.result / x)} />
                      </TipLine>
                    </>
                  );
                }}
              />
            )}
          </ChartFill>
        ) : (
          <p className="py-6 text-[12px] leading-4 text-text-secondary">{`No row of this choice has both a result and ${against === "volume" ? "a volume" : "an account value"}.`}</p>
        ))}
    </Panel>
  );
}
