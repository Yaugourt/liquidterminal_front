"use client";

import type { ReactNode } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { PanelState } from "@/components/socle/panel-state";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { pctText } from "../../hip3/shared/labels";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { contractsText, REASON } from "./labels";
import type { ListedRow, ListedTraded, ListedVerdict } from "./listed-traded";

const EMPTY: Readonly<Record<Exclude<ListedVerdict, "ok">, string>> = {
  "no-market": "No HIP-4 market is open",
  "one-group": "A single group holds everything: nothing to compare",
  "no-contracts": "The 24 hour volumes are not read",
  "nothing-traded": "No contract traded in 24 hours",
};

interface ListedTradedPanelProps {
  id: string;
  /** "by category", "by deployer". */
  suffix: string;
  /** The head of the name column. */
  noun: string;
  /** Null while nothing is read. */
  model: ListedTraded | null;
  state: PanelState & { onRetry: () => void };
  /** The name of a row in words (the tip, the picture's sentence). */
  text: (id: string) => string;
  /** The name of a row as a cell. It must take the keyboard focus, which is what opens the tip. */
  name: (id: string) => ReactNode;
}

/**
 * Listed against traded, one mirrored line a group: its part of the open markets to the left, its part of the contracts
 * traded in 24 hours to the right, both on one scale, each figure written at its own end. A true 0 stays and reads 0.0%.
 */
export function ListedTradedPanel({ id, suffix, noun, model, state, text, name }: ListedTradedPanelProps) {
  const covered = state.status === "loading" || state.status === "error";
  // A block read in part with no volume at all would draw one side only: that is not a comparison.
  const status = covered || model === null || model.verdict === "ok" ? state.status : "empty";
  const rows = model?.rows ?? [];
  const rowOf = new Map<string, ListedRow>(rows.map((row) => [row.id, row]));
  const first = rows[0];
  const claim =
    model?.verdict === "ok" && first && first.contractsShare !== null
      ? `${text(first.id)}: ${pctText(first.marketsShare)} of the open HIP-4 markets and ${pctText(first.contractsShare)} of the contracts traded in 24 hours.`
      : undefined;

  return (
    <Panel
      id={id}
      title="Listed against traded"
      suffix={suffix}
      capture={{ filename: id, claim }}
      legend={
        model && (
          <Legend
            items={[
              { label: `Left: share of the ${formatCount(model.markets)} open markets`, tone: "muted" },
              { label: model.contracts === null ? "Right: share of the contracts traded in 24 hours" : `Right: share of the ${contractsText(model.contracts)} contracts traded in 24 hours`, tone: "hip3" },
              { label: "Contracts are shares of an outcome, not dollars" },
            ]}
          />
        )
      }
      emptyLabel={model && model.verdict !== "ok" ? EMPTY[model.verdict] : "Nothing to compare"}
      skeletonSize={5}
      reserveHeight={180}
      {...state}
      status={status}
    >
      {model?.verdict === "ok" && (
        <FlowBars
          rows={rows.map((row) => ({ id: row.id, sold: row.marketsShare, bought: row.contractsShare ?? 0 }))}
          caption={`Share of the open markets and of the contracts traded in 24 hours, ${suffix}`}
          words={{ name: noun, left: "Listed", right: "Traded", end: "" }}
          tones={{ left: "bg-border-strong", right: "bg-series-1" }}
          rowHeight={32}
          name={(flow) => {
            const row = rowOf.get(flow.id);
            if (!row) return null;
            return (
              <span className="flex w-full items-baseline justify-between gap-3 max-[760px]:gap-2">
                {name(row.id)}
                <span className="mono text-text-primary">
                  {pctText(row.marketsShare)}
                  <span className="sr-only"> of the open markets</span>
                </span>
              </span>
            );
          }}
          end={(flow) => {
            const share = rowOf.get(flow.id)?.contractsShare ?? null;
            return share === null ? (
              <NoData reason={REASON.share} />
            ) : (
              <>
                {pctText(share)}
                <span className="sr-only"> of the contracts</span>
              </>
            );
          }}
          tip={(flow) => {
            const row = rowOf.get(flow.id);
            if (!row) return null;
            return (
              <>
                <TipTitle>{text(row.id)}</TipTitle>
                <TipLine>
                  <TipFigure label="Open markets" value={`${formatCount(row.markets)} of ${formatCount(model.markets)}`} />
                  <TipFigure label="Share" value={pctText(row.marketsShare)} />
                </TipLine>
                {row.contracts !== null && (
                  <TipLine>
                    <TipFigure label="Contracts, 24h" value={contractsText(row.contracts)} />
                    {row.contractsShare !== null && <TipFigure label="Share" value={pctText(row.contractsShare)} />}
                  </TipLine>
                )}
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
