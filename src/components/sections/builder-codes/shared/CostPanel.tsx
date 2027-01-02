"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { RankBar } from "@/components/socle/RankBar";
import type { BuilderRow } from "@/services/builder-codes";
import type { BlockPanelProps } from "../../perpetuals/shared/read";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { pctText } from "../../hip3/shared/labels";
import { bpText, onTenThousand } from "../trends/rates";
import { medianOf } from "../trends/model";
import { AppName } from "./AppName";
import { costRows, cutTo, heldScale } from "./ratios";

/** The height of a row of the ranked bars of the section. */
export const BAR_ROW = 28;

/**
 * What a user pays on each app, in basis points of what they trade: the app's own fee, then the rest (Hyperliquid's, and
 * the part of a HIP-3 or spot market's deployer). Two columns of
 * the ranking the page already reads, divided; averages of all the users of an app, over everything they trade there.
 */
export function CostPanel({ id, rows, population, rankedBy, state }: { id: string; rows: readonly BuilderRow[]; population: string; rankedBy: string; state: BlockPanelProps }) {
  const costs = useMemo(() => costRows(rows), [rows]);
  const scale = useMemo(() => heldScale(costs.map((cost) => Math.max(cost.all, cost.app))), [costs]);
  const share = useMemo(() => medianOf(costs.map((cost) => cost.share)), [costs]);
  const [dearest, cheapest] = [costs[0] ?? null, costs[costs.length - 1] ?? null];
  const rebated = costs.filter((cost) => cost.exchange < 0).length;
  const claim = share !== null ? `On the median app, ${pctText(share)} of the fees its users pay go to the app.` : undefined;
  return (
    <Panel
      id={id}
      title="What part of my fees goes to the app?"
      suffix={population}
      capture={{ filename: id, claim }}
      figures={
        cheapest &&
        dearest && (
          <Figures>
            <Figure label="Goes to the app" value={share === null ? <NoData reason="No fee was paid" /> : pctText(share)} sub="on the median app" />
            <Figure label="Least paid" size="sm" value={bpText(cheapest.all)} sub={onTenThousand(cheapest.all)} />
            <Figure label="Most paid" size="sm" value={bpText(dearest.all)} sub={onTenThousand(dearest.all)} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "The app's fee", tone: "hip3" },
            { label: "The rest: Hyperliquid's fee and the market deployer's part", tone: "muted" },
            { label: `The largest by ${rankedBy}` },
            { label: "Averages of all its users: your own rate depends on your volume and the market" },
            ...(scale.held > 0 ? [{ label: `${scale.held} past the scale, held at the edge` }] : []),
            ...(rebated > 0 ? [{ label: `${rebated} where the exchange pays back more than it takes` }] : []),
          ]}
        />
      }
      emptyLabel="No fee was paid"
      skeletonSize={10}
      {...state}
    >
      <RankBar
        caption="Fees paid on each app over the volume, in basis points, with the part of the app"
        head={["App", "", "All fees", "App"]}
        max={scale.max}
        rowHeight={BAR_ROW}
        rows={costs.map((cost) => {
          const [app, exchange] = cutTo([cost.app, cost.exchange], scale.max);
          return {
            id: cost.row.address,
            label: <AppName row={cost.row} />,
            segments: [
              { value: app, tone: "hip3" as const },
              { value: exchange, tone: "muted" as const },
            ],
            value: bpText(cost.all),
            share: cost.share === null ? <NoData reason="No fee was paid" /> : cost.share > 1 ? "all" : `${Math.round(cost.share * 100)}%`,
          };
        })}
      />
    </Panel>
  );
}
