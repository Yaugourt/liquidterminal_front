"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { BuilderCodesBuilders, BuilderCodesWindow } from "@/services/builder-codes";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../hip3/shared/labels";
import { builderLabel } from "../shared/BuilderCell";
import { fullCountText, usdText, WINDOW_TEXT } from "../shared/labels";
import { builderReach } from "./model";
import { ReachChart } from "./ReachChart";

const pick = (answer: BuilderCodesBuilders) => answer.ranking;
const EXPECTED = ["hypedexer"] as const;

/**
 * Many users or a few large ones: the builders of the ranking placed by users and volume. Made from the rows the page
 * already reads, no request of its own. Nothing is drawn under five builders.
 */
export function ReachPanel({ read, window }: { read: ReadState<BuilderCodesBuilders>; window: BuilderCodesWindow }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => builderReach(data.rows) === null });
  const ranking = read.data?.ranking.data ?? null;
  const reach = useMemo(() => (ranking ? builderReach(ranking.rows) : null), [ranking]);
  return (
    <Panel
      id="builder-codes-reach"
      title="Many users or a few large ones"
      suffix={phone ? undefined : `the builders listed, ${WINDOW_TEXT[window]}`}
      capture={{ filename: "builder-codes-users-and-volume" }}
      figures={
        reach && (
          <Figures>
            <Figure label={`The ${fullCountText(reach.small.count)} with the fewest users`} value={pctText(reach.small.volume)} sub={`of the volume listed${reach.small.fees === null ? "" : `, ${pctText(reach.small.fees)} of the fees`}`} />
            <Figure label="Volume per user, median" size="sm" value={usdText(reach.medianPerUser)} sub="of the builders listed" />
            <Figure label="Most volume per user" size="sm" value={usdText(reach.top.perUser)} sub={`${builderLabel(reach.top)}, ${fullCountText(reach.top.users)} ${reach.top.users === 1 ? "user" : "users"}`} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Up: volume, buyer side" },
            { label: "Area: builder fees" },
            { label: "Slanted lines: equal volume per user" },
            { label: "Each step of a scale is ten times the last" },
            ...(reach && reach.left > 0 ? [{ label: `${fullCountText(reach.left)} with no user or no volume, not drawn` }] : []),
          ]}
        />
      }
      emptyLabel="Too few builders to compare"
      reserveHeight={480}
      {...state}
    >
      {reach && <ReachChart reach={reach} height={phone ? 340 : 400} names={phone ? 3 : 8} />}
    </Panel>
  );
}
