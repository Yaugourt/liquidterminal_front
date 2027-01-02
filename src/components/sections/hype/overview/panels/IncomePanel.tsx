"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { HypeBlock, HypeOverviewIncome } from "@/services/hype";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { Fig, Figs, hypeDoor, ReadNotes, Val } from "../../shared/bits";
import { dayText, usdText } from "../../shared/format";
import { IncomeBars, OriginLegend, originsNotRead } from "../../shared/income";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { incomeWindow } from "../model";

export function IncomePanel({ block, state }: { block: HypeBlock<HypeOverviewIncome> | null; state: HypePanelProps }) {
  // Beside the taller fund panel the chart fills the height.
  const phone = useIsPhone();
  const [range, setRange] = useState<"7d" | "30d">("30d");
  const data = block?.data;
  const window = data ? incomeWindow(data, range) : null;
  const last = data ? incomeWindow(data, "lastFullDay") : null;
  const days = data ? data.days.slice(range === "7d" ? -7 : -30) : [];
  const notRead = data ? originsNotRead(data.origins) : [];
  const words = range === "7d" ? "7 days" : "30 days";
  return (
    <Panel
      id="hype-income"
      title="How much does Hyperliquid earn a day?"
      suffix={data ? `${words} to ${dayText(data.lastDay)}` : undefined}
      {...state}
      control={<PanelSegment label="Range" options={[{ value: "7d", label: "7d" }, { value: "30d", label: "30d" }]} value={range} onChange={setRange} />}
      capture={{ filename: "hype-income" }}
      figures={
        window ? (
          <Figs>
            <Fig lead label={`Last ${words}`} value={usdText(window.totalUsd)} sub={`measured ${usdText(window.measuredUsd)}, estimated ${usdText(window.estimatedUsd)}`} />
            {window.reserveUsd > 0 && <Fig label="Without the reserve payment" value={usdText(window.totalExcludingReserveUsd)} sub={`reserve yield ${usdText(window.reserveUsd)}`} />}
            <Fig label={window.reserveUsd > 0 ? "Per day, without it" : "Per day"} value={<Val text={usdText(window.perDayExcludingReserveUsd)} reason="No complete day in the range" />} sub={window.reserveUsd > 0 && window.perDayUsd !== null ? `${usdText(window.perDayUsd)} with it` : `${window.completeDays} complete days`} />
            {last && <Fig label="Last full day" value={usdText(last.totalUsd)} sub={dayText(last.to)} />}
          </Figs>
        ) : null
      }
      legend={<><OriginLegend days={days} notRead={notRead} /><ReadNotes block={block} income /></>}
      door={hypeDoor("Revenue")}
      skeleton="block"
      reserveHeight={230}
    >
      {data && <RowFill height={phone ? 230 : 310}>{(height) => <IncomeBars days={days} notRead={notRead} label={`Protocol income per day, by origin, ${words}`} height={height} />}</RowFill>}
    </Panel>
  );
}
