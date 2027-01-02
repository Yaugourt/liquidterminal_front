"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import type { ExposureLeverage, TradersExposure } from "@/services/traders";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, pctText } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { CHART_HEIGHT, LEVERAGE_TEXT, leverageSides } from "../model";
import type { ExposureRead } from "../read";
import { BucketTable } from "./BucketTable";
import { SidesMirror } from "./SidesMirror";

const pick = (answer: TradersExposure) => answer.leverage;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: ExposureLeverage) => data.buckets.every((row) => row.positions === 0);

const xText = (value: number | null) => (value === null ? "" : `${Number.isInteger(value) ? value : value.toFixed(1)}x`);

/**
 * Leverage in five buckets: the value on both sides, and in Tables the value and the count of each, with the margin type
 * (cross or isolated), all read from the same positions. Without the positions themselves the sides are not known: the table stays.
 */
export function LeveragePanel({ read }: { read: ExposureRead }) {
  const phone = useIsPhone();
  const twin = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.leverage.data ?? null;
  const margin = read.data?.margin.data ?? null;
  const rows = read.data?.positions.data?.rows ?? null;
  if (!data) return <Panel id="traders-exposure-leverage" title="Leverage and margin" skeletonSize={7} reserveHeight={CHART_HEIGHT} {...state} />;
  const form = rows ? twin : "table";
  const marginRows = margin
    ? [
        { key: "cross", label: "Cross", ...margin.cross },
        { key: "isolated", label: "Isolated", ...margin.isolated },
      ]
    : [];
  const positions = margin ? margin.cross.positions + margin.isolated.positions : null;

  return (
    <Panel
      id="traders-exposure-leverage"
      title={form === "chart" ? "How much leverage do they use?" : "Leverage and margin"}
      suffix="top traders, native"
      capture={{ filename: "traders-exposure-leverage" }}
      figures={
        <Figures>
          <Figure label="Median leverage" value={xText(data.median)} sub="by position" />
          <Figure label="Weighted median" size="sm" value={xText(data.weightedMedian)} sub="by value" />
          {margin && positions ? <Figure label="Isolated" size="sm" value={pctText(margin.isolated.value / Math.max(1, margin.cross.value + margin.isolated.value))} sub={`${countText(margin.isolated.positions)} positions`} /> : null}
        </Figures>
      }
      legend={<Legend items={[...(form === "chart" ? [{ label: "Short", tone: "down" as const }, { label: "Long", tone: "up" as const }] : []), { label: "Leverage: the setting Hyperliquid gives per position" }, { label: "Value of the positions" }]} />}
      emptyLabel="No open position"
      skeletonSize={7}
      {...state}
    >
      <Twin
        form={form}
        chart={<ChartFill height={CHART_HEIGHT}>{(height) => <SidesMirror lines={leverageSides(data.buckets, rows ?? [])} head="Leverage" caption="Value held long and short, by leverage" height={height} countOf="Positions" />}</ChartFill>}
        table={
          <div className="flex flex-col gap-5">
            <BucketTable caption="Open positions by leverage" head="Leverage" rows={data.buckets.map((row) => ({ key: row.key, label: LEVERAGE_TEXT[row.key] ?? row.key, value: row.value, positions: row.positions }))} phone={phone} />
            {margin && <BucketTable caption="Open positions by margin type" head="Margin" rows={marginRows} phone={phone} />}
          </div>
        }
      />
    </Panel>
  );
}

