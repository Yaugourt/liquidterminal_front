"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PriorityFeesOverview } from "@/services/priority-fees";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, priorityUse, shareText } from "../model";
import type { PfRead } from "../read";
import { EvenFill } from "../../shared/Twin";
import { UseCharts } from "./UseCharts";

const EXPECTED = ["hypedexer"] as const;
const pick = (answer: PriorityFeesOverview) => answer.daily;

/** Is paying for priority becoming normal? The share of the fills that paid and the addresses that paid, from the daily block the page already reads. */
export function UsePanel({ read, height }: { read: PfRead; height: number }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => priorityUse(data.days) === null });
  const daily = read.data?.daily.data ?? null;
  const use = useMemo(() => (daily ? priorityUse(daily.days) : null), [daily]);
  return (
    <Panel
      id="pf-use"
      title="Fills and addresses that pay"
      suffix={use && !phone ? "per full UTC day" : undefined}
      capture={{ filename: "priority-fills-and-payers" }}
      figures={
        use && (
          <Figures>
            <Figure label="Paying fills, median day" value={shareText(use.latest.share)} sub={use.first ? `${shareText(use.first.share)} in the first ${use.first.days} days` : `latest ${use.latest.days} days`} />
            <Figure label="Addresses, median day" size="sm" value={countText(use.latest.payers)} sub={use.first ? `${countText(use.first.payers)} in the first ${use.first.days} days` : `latest ${use.latest.days} days`} />
            <Figure label="Highest share" size="sm" value={shareText(use.highest.share)} sub={formatUtcDay(use.highest.day)} />
          </Figures>
        )
      }
      legend={
        use && (
          <Legend
            items={[
              { label: `Median day: the latest ${use.latest.days} days with a count` },
              ...(use.notCounted > 0 ? [{ label: `${use.notCounted} ${use.notCounted === 1 ? "day" : "days"} without a count: the lines are broken there` }] : []),
              { label: "Share: fills that paid over every fill of Hyperliquid" },
              { label: "Addresses are not people" },
              { label: "The running day is left out" },
            ]}
          />
        )
      }
      emptyLabel="Too few days with a count"
      skeletonSize={6}
      reserveHeight={height}
      {...state}
    >
      {use && (
        <EvenFill height={height}>{(tall) => <UseCharts use={use} height={tall} />}</EvenFill>
      )}
    </Panel>
  );
}
