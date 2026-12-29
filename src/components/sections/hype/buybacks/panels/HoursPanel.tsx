"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import type { BuybackPace, HypeBlock } from "@/services/hype";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { countText, dayText, plural, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { halvesText, hoursOfDay, hourText } from "../model";
import { HoursChart } from "./HoursChart";

/** At which hour does the fund buy? From the hours the Buying pace panel already reads. */
export function HoursPanel({ block, state }: { block: HypeBlock<BuybackPace> | null; state: HypePanelProps }) {
  const data = block?.data;
  const view = useMemo(() => (data ? hoursOfDay(data) : null), [data]);
  const phone = useIsPhone();
  const notRead = data?.windows.find((window) => window.key === "30d")?.hoursNotRead ?? 0;
  return (
    <Panel
      id="buybacks-hours"
      title="Hour of the day"
      suffix={view ? `${dayText(view.from)} to ${dayText(view.to)}` : undefined}
      {...state}
      status={data != null && view === null ? "empty" : state.status}
      emptyLabel="Too few days are read to compare the hours"
      capture={{ filename: "hype-buying-hours" }}
      figures={
        view && (
          <Figs>
            <Fig lead label="Busiest hour, UTC" value={hourText(view.busiest.hour)} sub={`median ${usdText(view.busiest.median)}`} />
            <Fig label="Quietest hour, UTC" value={hourText(view.quietest.hour)} sub={`median ${usdText(view.quietest.median)}`} />
            <Fig label="All hours, median" value={usdText(view.median)} sub={`${countText(view.dots.length)} hours read`} />
          </Figs>
        )
      }
      legend={
        view && (
          <>
            <Key ink="violet">Bought in one hour</Key>
            <Key ink="white">Median of that hour of the day</Key>
            {phone && <Key>{`Hours read: ${dayText(view.from)} to ${dayText(view.to)}`}</Key>}
            {view.halves && <Key>{halvesText(view)}</Key>}
            {view.top.held > 0 && <Key>{`${plural(view.top.held, "hour")} above ${usdText(view.top.cap)}: open dots on the top edge`}</Key>}
            {notRead > 0 && <Key>{`${plural(notRead, "hour")} of the last 30 days not read: left empty`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={280}
    >
      {view && <HoursChart view={view} height={280} />}
    </Panel>
  );
}
