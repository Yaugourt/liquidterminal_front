"use client";

import { DotRows, type DotLane } from "@/components/socle/charts/DotRows";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { CommissionClass, SetRow } from "@/services/validators";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { nameText } from "../shared/bits";
import { countText, hypeText, pctText } from "../shared/format";
import { commissionLanes } from "./charts-model";
import { CLASS_LABEL } from "./labels";

/** One dot an active validator, at its stake, on the lane of its class of commission: the tick is the stake in the middle of the class. */
export function CommissionDots({ rows, classes }: { rows: readonly SetRow[]; classes: readonly CommissionClass[] }) {
  const phone = useIsPhone();
  const lanes = commissionLanes(rows, classes);
  const most = Math.max(0, ...lanes.flatMap((lane) => lane.rows.map((row) => row.hype)));
  if (most <= 0) return null;
  const byAddress = new Map(lanes.flatMap((lane) => lane.rows.map((row) => [row.validator.address, row] as const)));
  const drawn: DotLane[] = lanes.map((lane) => ({
    id: lane.key,
    label: CLASS_LABEL[lane.key],
    sub: phone ? undefined : countText(lane.rows.length),
    points: lane.rows.map((row) => ({ id: row.validator.address, value: row.hype, tone: row.group ? "quiet" : "accent" })),
    mark: lane.medianHype,
    value: hypeText(lane.medianHype),
  }));
  const said = (id: string) => byAddress.get(id) as SetRow;
  return (
    <DotRows
      lanes={drawn}
      domain={[0, most * 1.03]}
      formatTick={(value) => (value === 0 ? "0" : hypeText(value).replace(".00", ""))}
      labelWidth={phone ? 84 : 120}
      valueWidth={phone ? 52 : 72}
      valueHead="Median"
      laneHeight={44}
      label="Stake of each active validator, by class of commission"
      describe={(_, point) => `${nameText(said(point.id).validator)}: ${hypeText(said(point.id).hype)} HYPE, commission ${pctText(said(point.id).commission)}`}
      tip={(_, point) => {
        const row = said(point.id);
        return (
          <>
            <TipTitle>{nameText(row.validator)}</TipTitle>
            <TipLine>
              <TipFigure label="Stake" value={hypeText(row.hype)} />
              <TipFigure label="Commission" value={pctText(row.commission)} />
              {row.rates && <TipFigure label="Rate, 30d" value={pctText(row.rates.month)} />}
            </TipLine>
          </>
        );
      }}
    />
  );
}
