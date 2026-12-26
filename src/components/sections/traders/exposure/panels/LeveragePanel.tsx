"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { ExposureLeverage, TradersExposure } from "@/services/traders";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, pctText } from "../../shared/labels";
import { LEVERAGE_TEXT } from "../model";
import type { ExposureRead } from "../read";
import { BucketTable } from "./BucketTable";

const pick = (answer: TradersExposure) => answer.leverage;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: ExposureLeverage) => data.buckets.every((row) => row.positions === 0);

const xText = (value: number | null) => (value === null ? "" : `${Number.isInteger(value) ? value : value.toFixed(1)}x`);

/** Leverage in five buckets by value and by count, and the margin type (cross or isolated) by value, all read from the same positions. */
export function LeveragePanel({ read }: { read: ExposureRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.leverage.data ?? null;
  const margin = read.data?.margin.data ?? null;
  if (!data) return null;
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
      title="Leverage and margin"
      suffix="top traders, native"
      capture={{ filename: "traders-exposure-leverage" }}
      figures={
        <Figures>
          <Figure label="Median leverage" value={xText(data.median)} sub="by position" />
          <Figure label="Weighted median" size="sm" value={xText(data.weightedMedian)} sub="by value" />
          {margin && positions ? <Figure label="Isolated" size="sm" value={pctText(margin.isolated.value / Math.max(1, margin.cross.value + margin.isolated.value))} sub={`${countText(margin.isolated.positions)} positions`} /> : null}
        </Figures>
      }
      legend={<Legend items={[{ label: "Leverage: the value Hyperliquid gives per position" }, { label: "Value is the position value" }]} />}
      emptyLabel="No open position"
      skeletonSize={7}
      {...state}
    >
      <div className="flex flex-col gap-5">
        <BucketTable caption="Open positions by leverage" head="Leverage" rows={data.buckets.map((row) => ({ key: row.key, label: LEVERAGE_TEXT[row.key] ?? row.key, value: row.value, positions: row.positions }))} phone={phone} />
        {margin && <BucketTable caption="Open positions by margin type" head="Margin" rows={marginRows} phone={phone} />}
      </div>
    </Panel>
  );
}

