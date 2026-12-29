"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Block } from "@/services/perps/types";
import { SPOT_BOOK_HOURS_REASON, type SpotBookHoursData, type SpotBookHours } from "@/services/spot/book-hours";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pairText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { bpText, collectingText, defaultPair, hourSpan, hourText, isFlat, sharedText, verdictText } from "../hours-model";
import { HoursChart } from "./HoursChart";

const EXPECTED = ["liquidterminal"] as const;
// The page draws this panel only with a back that has the route, so the block is there once the answer is.
const pick = (answer: SpotBookHours) => answer.block as Block<SpotBookHoursData>;

/** When is a spot order cheapest? The cost of one order at each UTC hour, over the days recorded, for one of the largest pairs. */
export function HoursPanel({ read }: { read: ReadState<SpotBookHours> }) {
  const [picked, setPicked] = useState<string | null>(null);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.pairs.length === 0 });
  const block = read.data?.block ?? null;
  const data = block?.data ?? null;
  const off = block?.status === "unavailable" && block.reasons[0] === SPOT_BOOK_HOURS_REASON.OFF;
  const pair = data && defaultPair(data, picked);
  const verdict = pair?.verdict ?? null;
  const flat = pair ? isFlat(pair.hours) : false;
  const drawn = pair && pair.hours.length > 0 && !flat ? pair : null;
  const note = block ? blockNote(block) : null;

  const nothing = off
    ? "Not collected yet"
    : data && pair && pair.hours.length === 0
      ? collectingText(pair, data.rules.minDays)
      : pair && flat
        ? `Every hour costs the same: ${bpText(pair.hours.find((row) => row.bp !== null)?.bp ?? 0)}`
        : undefined;

  const gap = drawn ? drawn.hours.filter((row) => row.bp === null).length : 0;
  const orderText = data ? `$${formatCount(data.rules.orderUsd)}` : "";

  return (
    <Panel
      id="spot-markets-hours"
      title="Cheapest hour to trade"
      suffix={data ? `${orderText} order, by UTC hour` : "by UTC hour"}
      control={
        data && pair && data.pairs.length > 1 ? (
          <PanelSelect label="Pair" options={data.pairs.map((row) => ({ value: row.coin, label: pairText(row) }))} value={pair.coin} onChange={setPicked} />
        ) : undefined
      }
      capture={{ filename: "spot-cost-by-hour", claim: drawn ? verdictText(drawn) : undefined }}
      figures={
        drawn && (
          // Left out of a Capture image, whose sentence names the hours: with them the chart loses its axis and legend.
          <div data-capture-hide>
            <Figures>
              {verdict?.clear ? (
                <>
                  <Figure label={`${pairText(drawn)}: cheapest hour`} value={`${hourText(verdict.cheapestHours[0])} UTC`} sub={`${bpText(verdict.cheapestBp)}${sharedText(verdict.cheapestHours)}`} />
                  <Figure label="Dearest hour" size="sm" value={`${hourText(verdict.dearestHours[0])} UTC`} sub={`${bpText(verdict.dearestBp)}${sharedText(verdict.dearestHours)}`} />
                </>
              ) : (
                <Figure
                  label={`${pairText(drawn)}: cheapest hour`}
                  word
                  value={verdict ? "No clear hour" : "Not named"}
                  sub={verdict ? `Hours differ by ${bpText(verdict.gapBp)}, needs over ${bpText(verdict.neededBp)}` : "Some hours have too few readings"}
                />
              )}
              <Figure label="Full days read" size="sm" value={formatCount(drawn.days)} />
            </Figures>
          </div>
        )
      }
      legend={
        drawn &&
        data && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: `Dot: median over ${formatCount(drawn.days)} days of the cost in that hour, bp of the mid price, mean of a buy and a sell`, tone: "hip3" },
              { label: "Bar: the middle half of those days" },
              ...(verdict?.clear ? [{ label: "Ringed: the cheapest and the dearest hour" }] : []),
              { label: "One book read per pair and hour, UTC" },
              ...(drawn.leftOut > 0 ? [{ label: `${formatCount(drawn.leftOut)} readings left out: a side of the book read could not fill the order` }] : []),
              ...(gap > 0 ? [{ label: `${formatCount(gap)} ${gap === 1 ? "hour" : "hours"} with too few readings, left empty` }] : []),
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      skeleton="block"
      reserveHeight={drawn || !data ? 220 : undefined}
      {...state}
      status={nothing ? "empty" : state.status}
      emptyLabel={nothing}
    >
      {drawn && data && (
        <HoursChart
          hours={drawn.hours}
          ringed={verdict?.clear ? [...verdict.cheapestHours, ...verdict.dearestHours] : []}
          // Low enough for a Capture image to keep the legend.
          height={220}
          label={`Cost of a ${orderText} order on ${pairText(drawn)} by UTC hour, in basis points`}
          describe={(hour) => {
            const row = drawn.hours[hour];
            return row.bp === null ? `${hourSpan(hour)}: too few readings` : `${hourSpan(hour)}: median ${bpText(row.bp)}`;
          }}
          tip={(hour) => {
            const row = drawn.hours[hour];
            return (
              <>
                <TipTitle>{hourSpan(hour)}</TipTitle>
                {row.bp === null || row.q1 === null || row.q3 === null ? (
                  <TipLine>Too few readings</TipLine>
                ) : (
                  <>
                    <TipLine>
                      <TipFigure label="Median cost" value={bpText(row.bp)} />
                    </TipLine>
                    <TipLine>
                      <TipFigure label="Middle half of the days" value={`${bpText(row.q1)} to ${bpText(row.q3)}`} />
                    </TipLine>
                  </>
                )}
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
