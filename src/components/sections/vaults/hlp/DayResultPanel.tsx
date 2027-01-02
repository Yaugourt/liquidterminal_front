"use client";

import { DayBars } from "@/components/socle/charts/DayBars";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HlpDaily, HlpResultDay } from "@/services/vaults/hlp-daily";
import type { ReadState } from "../../perpetuals/shared/read";
import { Fig, Figs, Signed, Val } from "../shared/bits";
import { dayHoursText, daySlots, lastDays } from "../shared/days";
import { FoldTable, type FoldColumn } from "../shared/FoldTable";
import { countText, dayText, plural, signedUsdText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import { middle } from "../shared/spread";
import { Twin, useTwinPart } from "../shared/Twin";
import { stateOf } from "./DailyPanels";
import { noDays, storedText } from "./daily";

/** The newest calendar days of the panel, drawn and listed: past this a bar is a hairline. */
const DAYS_DRAWN = 90;
const HEIGHT = 270;

const COLUMNS: readonly FoldColumn<HlpResultDay>[] = [
  { id: "day", header: "Day", width: "minmax(0,1fr)", cell: (row) => dayText(Date.parse(row.day)) },
  { id: "result", header: "Result of HLP", width: "auto", numeric: true, phone: true, cell: (row) => <Signed value={row.resultUsd} /> },
  { id: "liquidated", header: "Liquidated on Hyperliquid", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={usdText(row.liquidatedUsd)} reason="The stored liquidations do not cover that day" /> },
];

/** Does HLP earn every day: its result of each closed UTC day; in Tables, the days one by one with what was liquidated. */
export function DayResultPanel({ read }: { read: ReadState<HlpDaily> }) {
  const block = read.data?.results;
  const data = block?.data ?? null;
  const part = useTwinPart("chart");
  const phone = useIsPhone();
  const state = stateOf(read, block);
  const nothing = noDays(block);
  const days = data?.days ?? [];
  // The title, the figures, the chart and the table all cover these days.
  const shown = lastDays(days, DAYS_DRAWN);
  const slots = daySlots(shown.map((row) => ({ day: row.day, from: row.from, to: row.to, usd: row.resultUsd })), DAYS_DRAWN);
  const results = shown.map((row) => row.resultUsd);
  const up = results.filter((usd) => usd > 0).length;
  const empty = slots.filter((slot) => slot.value === null).length;
  const best = shown.length > 0 ? shown.reduce((a, b) => (b.resultUsd > a.resultUsd ? b : a)) : null;
  const worst = shown.length > 0 ? shown.reduce((a, b) => (b.resultUsd < a.resultUsd ? b : a)) : null;
  return (
    <Panel
      id="hlp-days"
      title="Does HLP earn every day?"
      suffix={slots.length > 0 ? `last ${plural(slots.length, "day")}` : undefined}
      source={part === "table" ? ["hyperliquid", "liquidterminal"] : "hyperliquid"}
      {...state}
      status={nothing ? "empty" : state.status}
      emptyLabel={nothing ?? undefined}
      skeleton="block"
      reserveHeight={HEIGHT + 60}
      figures={
        best &&
        worst && (
          <Figs>
            <Fig lead label="Days that gained" value={`${countText(up)} of ${countText(shown.length)}`} sub={`middle day ${signedUsdText(middle(results))}`} />
            <Fig label="Best day" value={signedUsdText(best.resultUsd)} sub={dayText(Date.parse(best.day))} />
            <Fig label="Worst day" value={signedUsdText(worst.resultUsd)} sub={dayText(Date.parse(worst.day))} />
          </Figs>
        )
      }
      legend={
        best && (
          <>
            <Key>Closed UTC days, inner vaults included, deposits left out</Key>
            <Key>{dayHoursText(shown)}</Key>
            {part === "chart" && empty > 0 && <Key>{`Hatched: ${plural(empty, "day")} without a result`}</Key>}
            {part === "table" && empty > 0 && <Key>{`${plural(empty, "day")} without a result`}</Key>}
            {part === "table" && data && <Key>{storedText(data)}</Key>}
          </>
        )
      }
    >
      {best && (
        <Twin
          part={part}
          chart={
            <ChartFill height={HEIGHT}>
              {(height) => (
                <DayBars
                  signed
                  slots={slots}
                  height={height}
                  label={`Result of HLP by day, last ${plural(slots.length, "day")}`}
                  tip={(slot) => (
                    <>
                      <TipTitle>{dayText(Date.parse(slot.day))}</TipTitle>
                      <TipLine>{slot.value === null ? "No result that day" : <TipFigure label="HLP" value={signedUsdText(slot.value)} />}</TipLine>
                    </>
                  )}
                />
              )}
            </ChartFill>
          }
          table={<FoldTable caption="HLP day by day" columns={COLUMNS} rows={[...shown].reverse()} rowId={(row) => row.day} rowHeight={28} pageSize={phone ? 10 : 5} />}
        />
      )}
    </Panel>
  );
}
