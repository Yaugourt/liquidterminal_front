"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { useHip4Activity, type Hip4Activity, type Hip4ActivityWhere } from "@/services/hip4";
import { pctText } from "../../../hip3/shared/labels";
import { useReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { deployerLabel, DeployerName } from "../../shared/DeployerName";
import { hip4Door } from "../../shared/doors";
import { MissingLine } from "../../shared/MissingLine";
import { tradedOfOpen } from "../charts-model";

const pick = (answer: Hip4Activity) => answer.where;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4ActivityWhere) => data.marketsOpen === 0;

/**
 * Do the markets a deployer lists find a trade? Its open markets with no contract in 24 hours to the left, those with one
 * to the right, as shares of its own open markets so a small deployer reads like a large one, the counts written at both
 * ends. The answer of the Deployers tab does not count them: it is the read of the Activity tab, at its own pace, asked
 * only while this panel is on screen.
 */
export function TradedPanel() {
  const read = useReadState(useHip4Activity());
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.where;
  const data = block?.data ?? null;
  const model = useMemo(() => (data ? tradedOfOpen(data.byDeployer) : null), [data]);
  const rows = model?.rows ?? [];
  const rowOf = new Map(rows.map((row) => [row.deployer, row]));

  if (block && block.data === null) return <MissingLine name="The markets that traded" plural block={block} onRetry={read.refetch} />;

  return (
    <Panel
      id="hip4-deployers-traded"
      title="Open markets that traded"
      suffix="24 hours, by deployer"
      capture={{ filename: "hip4-deployers-markets-traded", claim: model && model.open > 0 ? `${formatCount(model.traded)} of the ${formatCount(model.open)} open HIP-4 markets traded a contract in 24 hours.` : undefined }}
      figures={
        model &&
        model.open > 0 && (
          <Figures>
            <Figure label="Open markets that traded" value={formatCount(model.traded)} sub={`of ${formatCount(model.open)}`} />
            <Figure label="With no trade" size="sm" value={formatCount(model.open - model.traded)} sub={pctText((model.open - model.traded) / model.open)} />
          </Figures>
        )
      }
      legend={
        model && (
          <Legend>
            <span>Bars: share of each deployer&apos;s own open markets; figures: markets</span>
            {model.none.length > 0 && <span>{`No open market: ${model.none.map(deployerLabel).join(", ")}`}</span>}
          </Legend>
        )
      }
      door={hip4Door("Activity")}
      skeletonSize={4}
      reserveHeight={180}
      {...state}
      status={data !== null && (model === null || rows.length === 0) ? "empty" : state.status}
      emptyLabel={data !== null && model === null ? "The 24 hour volumes are not read" : "No open market"}
    >
      {rows.length > 0 && (
        <FlowBars
          rows={rows.map((row) => ({ id: row.deployer, sold: row.idle / row.open, bought: row.traded / row.open }))}
          caption="Open markets with no trade and with a trade in 24 hours, by deployer"
          words={{ name: "Deployer", left: "No trade", right: "Traded", end: "" }}
          tones={{ left: "bg-border-strong", right: "bg-series-1" }}
          rowHeight={40}
          name={(flow) => {
            const row = rowOf.get(flow.id);
            if (!row) return null;
            return (
              <span className="flex w-full items-baseline justify-between gap-3 max-[760px]:gap-2">
                <DeployerName deployer={row.deployer} listed={row.inRegistry} />
                <span className="mono text-text-primary">
                  {formatCount(row.idle)}
                  <span className="sr-only"> with no trade</span>
                </span>
              </span>
            );
          }}
          end={(flow) => (
            <>
              {formatCount(rowOf.get(flow.id)?.traded ?? 0)}
              <span className="sr-only"> traded</span>
            </>
          )}
          tip={(flow) => {
            const row = rowOf.get(flow.id);
            if (!row) return null;
            return (
              <>
                <TipTitle>{deployerLabel(row.deployer)}</TipTitle>
                <TipLine>
                  <TipFigure label="Traded" value={`${formatCount(row.traded)} of ${formatCount(row.open)}`} />
                  <TipFigure label="Share" value={pctText(row.traded / row.open)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
