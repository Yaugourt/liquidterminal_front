"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { PriorityFeesOverview } from "@/services/priority-fees";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { burnAndMoves, countText, hypeText, MOVE_RECENT, shareText } from "../model";
import type { PfRead } from "../read";
import { EvenFill } from "../../shared/Twin";
import { MovesChart } from "./MovesChart";

const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const pick = (answer: PriorityFeesOverview) => answer.daily;

/** Is priority paid when the market moves? The daily burn against the range of BTC, two fields of the daily block the page already reads. */
export function MovesPanel({ read, height }: { read: PfRead; height: number }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => burnAndMoves(data.days) === null });
  const daily = read.data?.daily.data ?? null;
  const moves = useMemo(() => (daily ? burnAndMoves(daily.days) : null), [daily]);
  return (
    <Panel
      id="pf-moves"
      title="Burn when BTC moves"
      suffix={moves && !phone ? `${countText(moves.days.length)} full days, UTC` : undefined}
      capture={{ filename: "priority-burn-and-btc" }}
      figures={
        moves && (
          <Figures>
            <Figure label="Median day, BTC moves most" value={`${hypeText(moves.wild.hype)} HYPE`} sub={`a third of the days, range from ${shareText(moves.wild.from)}`} />
            <Figure label="Median day, BTC moves least" size="sm" value={`${hypeText(moves.calm.hype)} HYPE`} sub={`a third of the days, range up to ${shareText(moves.calm.upTo)}`} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: `The latest ${MOVE_RECENT} days`, tone: "hip3" },
            { label: "The days before", tone: "muted" },
            { label: "Range: high minus low, over the open" },
            { label: "Both scales grow by ratio" },
            { label: "Two things that move together, not a cause" },
          ]}
        />
      }
      emptyLabel="Too few full days to compare"
      skeletonSize={6}
      reserveHeight={height}
      {...state}
    >
      {moves && (
        <EvenFill height={height}>{(tall) => <MovesChart moves={moves} height={tall} />}</EvenFill>
      )}
    </Panel>
  );
}
