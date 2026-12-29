"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { HIP4_ODDS_REASON, type Hip4OddsData, type Hip4OddsKey, type Hip4OddsLine, type Hip4OddsMoves } from "@/services/hip4/odds-moves";
import type { Block } from "@/services/perps/types";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { MarketLink } from "../../shared/MarketLink";
import { claimText, emptyText, endNames, HOUR_MS, oddsText, outcomeName, pointsText, WINDOW_WORDS, WINDOWS, youngText } from "../odds-model";
import { LINE_INKS, OddsChart } from "./OddsChart";

const EXPECTED = ["hyperliquid", "liquidterminal"] as const;
// The page draws this panel only with a back that has the route, so the block is there once the answer is.
const pick = (answer: Hip4OddsMoves) => answer.block as Block<Hip4OddsData>;

/** The key under the lines: the whole names, which market each is of, and where its odds went. */
function Key({ lines }: { lines: readonly Hip4OddsLine[] }) {
  return (
    <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 max-[900px]:grid-cols-1">
      {lines.map((line, i) => (
        <li key={line.outcomeId} className="flex min-w-0 items-start gap-2 text-[12px] leading-4">
          <i aria-hidden className={cn("mt-[7px] w-4 shrink-0 border-t-2", LINE_INKS[i % LINE_INKS.length].swatch, LINE_INKS[i % LINE_INKS.length].dashed && "border-dashed")} />
          <span className="min-w-0 flex-1">
            <MarketLink market={{ kind: line.marketKind, id: line.marketId }} className="block break-words text-[13px] text-text-primary">
              {outcomeName(line)}
            </MarketLink>
            {line.name !== null && <span className="block break-words text-text-secondary">{line.title}</span>}
          </span>
          <span className="shrink-0 text-right">
            <b className={cn("mono block text-[13px] font-medium", line.last >= line.first ? "text-up" : "text-down")}>{pointsText(line.first, line.last)}</b>
            <span className="mono block text-text-secondary">{`${oddsText(line.first)} to ${oddsText(line.last)}`}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Whose odds moved? The open outcomes with the largest moves over a day or a week, hour by hour. */
export function OddsPanel({ read }: { read: ReadState<Hip4OddsMoves> }) {
  const phone = useIsPhone();
  const [key, setKey] = useState<Hip4OddsKey>("24h");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.block ?? null;
  const data = block?.data ?? null;
  const off = block?.status === "unavailable" && block.reasons[0] === HIP4_ODDS_REASON.OFF;
  const window = data?.windows[key] ?? null;
  const nothing = off ? "Not collected yet" : data ? emptyText(data, key) : undefined;
  const drawn = window && !nothing ? window : null;
  const names = drawn ? endNames(drawn.lines) : [];
  const top = drawn?.lines[0];
  const young = data ? youngText(data, key) : null;

  return (
    <Panel
      id="hip4-odds-moves"
      title="Whose odds moved"
      suffix={`last ${WINDOW_WORDS[key]}, by UTC hour`}
      control={data ? <PanelSegment<Hip4OddsKey> label="Window" options={WINDOWS} value={key} onChange={setKey} /> : undefined}
      capture={{ filename: `hip4-odds-moves-${key}`, claim: drawn ? claimText(drawn, key) : undefined }}
      figures={
        top &&
        drawn && (
          // Left out of a Capture image, as the key under the lines: with them the chart does not fit, and the lines carry their names.
          <div data-capture-hide>
            <Figures>
              <Figure label="Largest move" value={pointsText(top.first, top.last)} tone={top.last >= top.first ? "up" : "down"} sub={`${oddsText(top.first)} to ${oddsText(top.last)}`} />
              <Figure label="Outcomes compared" size="sm" value={formatCount(drawn.compared)} sub="open, quoted at both ends" />
            </Figures>
          </div>
        )
      }
      legend={
        drawn && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: "Odds: the mid price of the Yes side, or of the side named, one reading an hour, UTC" },
              { label: `The ${drawn.lines.length === 1 ? "largest move" : `${formatCount(drawn.lines.length)} largest moves`} from the first reading of the window to the last, outcomes still open only` },
              { label: "An hour with no quote is left empty" },
              ...(young ? [{ label: young }] : []),
              ...(block?.status === "stale" ? [{ label: "The hourly record is behind" }] : []),
            ]}
          />
        )
      }
      skeleton="block"
      reserveHeight={drawn || !data ? (phone ? 560 : 360) : undefined}
      {...state}
      status={nothing ? "empty" : state.status}
      emptyLabel={nothing}
    >
      {drawn && (
        <>
          <OddsChart
            lines={drawn.lines.map((line, i) => ({ id: line.outcomeId, name: names[i], values: line.values }))}
            from={drawn.from}
            height={230}
            label={`Odds of the outcomes that moved the most over ${WINDOW_WORDS[key]}, by UTC hour`}
            describe={(index) => `${formatReadTime(drawn.from + index * HOUR_MS, "stamp")}: ${drawn.lines.flatMap((line, i) => (line.values[index] === null ? [] : [`${names[i]} ${oddsText(line.values[index])}`])).join(", ") || "no quote"}`}
            tip={(index) => (
              <>
                <TipTitle>{formatReadTime(drawn.from + index * HOUR_MS, "stamp")}</TipTitle>
                {drawn.lines.map((line) => {
                  const value = line.values[index];
                  return value === null || value === undefined ? null : (
                    <TipLine key={line.outcomeId}>
                      <TipFigure label={line.name === null ? outcomeName(line) : `${outcomeName(line)}, ${line.title}`} value={oddsText(value)} />
                    </TipLine>
                  );
                })}
                {drawn.lines.every((line) => line.values[index] === null) && <TipLine>No quote this hour</TipLine>}
              </>
            )}
          />
          <div data-capture-hide>
            <Key lines={drawn.lines} />
          </div>
        </>
      )}
    </Panel>
  );
}
