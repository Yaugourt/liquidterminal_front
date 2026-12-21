"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { ExposureDistance, TradersExposure } from "@/services/traders";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText } from "../../shared/labels";
import { DISTANCE_TEXT, INDICATIVE_NOTE } from "../model";
import type { ExposureRead } from "../read";
import { BucketTable } from "./BucketTable";

const pick = (answer: TradersExposure) => answer.distance;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: ExposureDistance) => data.counted + data.noPrice + data.above + data.pastMark === 0;

/**
 * Open positions by distance from the mark to the liquidation price. Only positions with a price and a distance up to 100%
 * are bucketed; those without a price and those above 100% (indicative with cross margin) are counted apart, never mixed in.
 */
export function DistancePanel({ read }: { read: ExposureRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.distance.data ?? null;
  if (!data) return null;
  const all = data.counted + data.noPrice + data.above + data.pastMark;

  return (
    <Panel
      id="traders-exposure-distance"
      title="Distance to liquidation"
      suffix="top traders, native, up to 100%"
      capture={{ filename: "traders-exposure-distance" }}
      figures={
        <Figures>
          <Figure label="Counted here" value={countText(data.counted)} sub={`of ${countText(all)} positions`} />
          <Figure label="No price given" size="sm" value={countText(data.noPrice)} sub="Hyperliquid gives none" />
          <Figure label="Above 100%" size="sm" value={countText(data.above)} sub="indicative, not counted" />
          {data.pastMark > 0 ? <Figure label="Past the mark" size="sm" value={countText(data.pastMark)} sub="read between two marks" /> : null}
        </Figures>
      }
      legend={<Legend items={[{ label: "From the mark of the same read, on the losing side" }, { label: INDICATIVE_NOTE }]} />}
      emptyLabel="No open position"
      skeletonSize={5}
      {...state}
    >
      <BucketTable caption="Open positions by distance to liquidation" head="Distance" rows={data.buckets.map((row) => ({ key: row.key, label: DISTANCE_TEXT[row.key] ?? row.key, value: row.value, positions: row.positions }))} phone={phone} />
    </Panel>
  );
}
