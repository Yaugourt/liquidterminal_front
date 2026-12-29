"use client";

import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { BuybacksShareOfVolume } from "@/services/hype";
import { BarChart } from "../../shared/BarChart";
import { dayText, dayYearText, hypeText, shareText } from "../../shared/format";
import { shareSlots } from "../model";

/** The fund's share of the HYPE/USDC volume, one bar a day from zero: the same drawing on the Screen and in the Report. */
export function ShareBars({ data, height }: { data: BuybacksShareOfVolume; height: number }) {
  const slots = shareSlots(data);
  return (
    <BarChart
      slots={slots.map(({ day, read }) => ({ key: day, mark: dayText(day), gap: read === null, stacks: [[{ value: read?.share ?? 0, ink: "violet" as const }]] }))}
      label={`Share of the HYPE/USDC volume bought by the Assistance Fund per UTC day, ${dayText(data.from)} to ${dayText(data.to)}`}
      axisText={(share) => `${Number((share * 100).toFixed(1))}%`}
      totalText={shareText}
      height={height}
      tip={(index) => {
        const { day, read } = slots[index];
        return (
          <>
            <TipTitle>{dayYearText(day)}</TipTitle>
            {read === null ? (
              <TipLine>The purchases or the volume were not read</TipLine>
            ) : (
              <>
                <TipLine><TipFigure label="Share of the volume" value={shareText(read.share)} /></TipLine>
                <TipLine><TipFigure label="Bought, HYPE" value={hypeText(read.boughtHype)} /></TipLine>
                <TipLine><TipFigure label="Traded, HYPE" value={hypeText(read.volumeHype)} /></TipLine>
              </>
            )}
          </>
        );
      }}
    />
  );
}
