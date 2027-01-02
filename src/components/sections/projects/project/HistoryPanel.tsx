"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { ProjectHistory, ProjectPage } from "@/services/projects";
import { changeText } from "../../hip3/shared/labels";
import { Key } from "../../hype/shared/ink";
import { LinesChart } from "../../hype/shared/LinesChart";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { dayText, INDEX_LABEL } from "../shared/labels";
import { hypeNotRead } from "../shared/reasons";
import { growthOf } from "./growth";

export const HISTORY_TITLE = "Has it grown, or did HYPE go up?";
const pick = (answer: ProjectPage) => answer.history;
const NO_FOOT_SOURCE = [] as const;
const isEmpty = (data: ProjectHistory) => growthOf(data) === null;

/**
 * The value of the project on Hyperliquid from a common start, in dollars and counted in HYPE. The two lines part by the
 * price of HYPE alone: where only the dollars rise, nobody deposited. The page leaves the panel out without enough days
 * for a curve; the months, in the panel beside it, stay true with fewer. When HYPE's price was not read, the panel stays
 * and says it could not load.
 */
export function HistoryPanel({ read }: { read: ReadState<ProjectPage> }) {
  const block = useBlockPanel(read, pick, { expected: NO_FOOT_SOURCE, isEmpty });
  const state = hypeNotRead(read.data?.history) ? { ...block, status: "error" as const } : block;
  const data = read.data?.history.data ?? null;
  const growth = useMemo(() => (data ? growthOf(data) : null), [data]);
  const day = (index: number) => (growth ? dayText(growth.days[index]) : "");
  const at = (values: ReadonlyArray<number | null> | undefined, index: number) => (values?.[index] == null ? "no figure" : (values[index] as number).toFixed(0));
  return (
    <Panel
      id="project-history"
      title={HISTORY_TITLE}
      suffix={growth ? `since ${dayText(growth.days[0])}` : "on Hyperliquid"}
      capture={{ filename: "project-growth", claim: growth ? `Its value on Hyperliquid moved ${changeText(growth.usdChange)} in dollars and ${changeText(growth.hypeChange)} counted in HYPE since ${dayText(growth.days[0])}, by a third-party index.` : undefined }}
      figures={
        growth && (
          <Figures>
            <Figure label="In dollars" value={changeText(growth.usdChange)} sub={`${dayText(growth.days[0])} to ${dayText(growth.lastDay)}`} />
            <Figure label="Counted in HYPE" value={changeText(growth.hypeChange)} sub="the price taken out" />
          </Figures>
        )
      }
      legend={
        <>
          <Key ink="blue">In dollars</Key>
          <Key ink="amber">Counted in HYPE</Key>
          <Legend items={[{ label: "Both start at 100; the scale does not start at zero" }, { label: "Stablecoin deposits fall in the HYPE count when its price rises, and rise when it falls" }, { label: `Source: Hyperliquid for HYPE's price, ${INDEX_LABEL.toLowerCase()} for the TVL` }]} />
        </>
      }
      emptyLabel="No day is stored for this project"
      skeleton="block"
      reserveHeight={280}
      {...state}
      source={NO_FOOT_SOURCE}
    >
      {growth && (
        <ChartFill height={260}>
          {(height) => (
            <LinesChart
              height={height}
              days={growth.days}
              series={[
                { id: "usd", ink: "blue", values: growth.usd },
                { id: "hype", ink: "amber", values: growth.hype },
              ]}
              level={{ value: 100, text: "" }}
              label="Value of the project on Hyperliquid in dollars and counted in HYPE, 100 on the first day"
              axisText={(value) => String(Math.round(value))}
              describe={(index) => `${day(index)}: in dollars ${at(growth.usd, index)}, counted in HYPE ${at(growth.hype, index)}`}
              tip={(index) => (
                <>
                  <TipTitle>{day(index)}, 00:00 UTC</TipTitle>
                  <TipLine>
                    <TipFigure label="In dollars" value={at(growth.usd, index)} />
                    <TipFigure label="Counted in HYPE" value={at(growth.hype, index)} />
                  </TipLine>
                  <TipLine>{`100 is ${day(0)}`}</TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
