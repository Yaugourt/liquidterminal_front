"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { BuybacksBesideIncome, HypeBlock } from "@/services/hype";
import { BarChart } from "../../shared/BarChart";
import { Fig, Figs, hypeDoor, ReadNotes } from "../../shared/bits";
import { dayText, dayYearText, plural, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { onDayAxis } from "../model";

export function BesideIncomePanel({ block, state }: { block: HypeBlock<BuybacksBesideIncome> | null; state: HypePanelProps }) {
  const data = block?.data;
  const axis = data ? onDayAxis(data.days) : [];
  const t = data?.totals;
  return (
    <Panel
      id="buybacks-income"
      title="Does the income go into HYPE?"
      suffix={axis.length > 0 ? `${dayText(axis[0].day)} to ${dayText(axis[axis.length - 1].day)}` : undefined}
      {...state}
      capture={{ filename: "hype-buybacks-and-income" }}
      figures={
        t ? (
          <Figs>
            <Fig lead label="Bought" value={usdText(t.boughtUsd)} sub={`${plural(t.days, "day")} with both readings`} />
            <Fig label="Protocol income" value={usdText(t.incomeUsd)} sub={`of which estimated ${usdText(t.estimatedUsd)}`} />
            {t.reserveUsd > 0 && <Fig label="Without the reserve" value={usdText(t.incomeExcludingReserveUsd)} sub={`reserve yield ${usdText(t.reserveUsd)}`} />}
          </Figs>
        ) : null
      }
      legend={
        <>
          <Key ink="violet">Bought</Key>
          <Key ink="blue">Income, measured</Key>
          <Key ink="blue" fill="estimated">Income, estimated</Key>
          {t && t.reserveUsd > 0 && <Key ink="white">Reserve yield</Key>}
          {data && data.daysLeftOut.length > 0 && <Key>{`${plural(data.daysLeftOut.length, "day")} left out: the purchases or the income of the day were not read`}</Key>}
          <ReadNotes block={block} income />
        </>
      }
      door={hypeDoor("Revenue")}
      skeleton="block"
      reserveHeight={240}
    >
      {data && (
        <RowFill height={240}>
          {(height) => (
            <BarChart
              slots={axis.map(({ day, row }) => ({
                key: day,
                mark: dayText(day),
                gap: row === null,
                stacks: [
                  [{ value: row?.boughtUsd ?? 0, ink: "violet" }],
                  [
                    { value: row?.measuredExcludingReserveUsd ?? 0, ink: "blue" },
                    { value: row?.estimatedUsd ?? 0, ink: "blue", estimated: true },
                    { value: row?.reserveUsd ?? 0, ink: "white" },
                  ],
                ],
              }))}
              label="HYPE bought by the fund and income of the protocol per UTC day, in dollars"
              axisText={formatUsdAxis}
              totalText={usdText}
              height={height}
              tip={(i) => {
                const { day, row } = axis[i];
                return (
                  <>
                    <TipTitle>{dayYearText(day)}</TipTitle>
                    {row === null ? <TipLine>Not read</TipLine> : (
                      <>
                        <TipLine><TipFigure label="Bought" value={usdText(row.boughtUsd)} /></TipLine>
                        <TipLine><TipFigure label="Income, measured" value={usdText(row.measuredExcludingReserveUsd)} /></TipLine>
                        <TipLine><TipFigure label="Income, estimated" value={usdText(row.estimatedUsd)} /></TipLine>
                        {row.reserveUsd > 0 && <TipLine><TipFigure label="Reserve yield" value={usdText(row.reserveUsd)} /></TipLine>}
                      </>
                    )}
                  </>
                );
              }}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
