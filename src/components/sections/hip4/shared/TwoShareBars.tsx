"use client";

import type { ReactNode } from "react";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { pctText } from "../../hip3/shared/labels";
import { NoData } from "../../perpetuals/shared/checkup/NoData";

/** Two parts of two different wholes for one group; `right` is null when its whole is not read. */
export interface TwoShares {
  id: string;
  left: number;
  right: number | null;
}

interface TwoShareBarsProps {
  rows: readonly TwoShares[];
  caption: string;
  /** The head of the name column. */
  noun: string;
  /** The head of each side, one short word, and what its figures are a share of (for a screen reader). */
  left: { head: string; of: string };
  right: { head: string; of: string };
  /** Why a right share is missing. */
  missing: string;
  /** The name of a row as a cell. It must take the keyboard focus, which is what opens the tip. */
  name: (id: string) => ReactNode;
  tip: (id: string) => ReactNode;
}

/**
 * The mirrored bars of two shares on one scale: the left one is written beside the name, the right one at the end of the
 * line. A true 0 has no bar and reads 0.0%.
 */
export function TwoShareBars({ rows, caption, noun, left, right, missing, name, tip }: TwoShareBarsProps) {
  const rowOf = new Map(rows.map((row) => [row.id, row]));
  return (
    <FlowBars
      rows={rows.map((row) => ({ id: row.id, sold: row.left, bought: row.right ?? 0 }))}
      caption={caption}
      words={{ name: noun, left: left.head, right: right.head, end: "" }}
      tones={{ left: "bg-border-strong", right: "bg-series-1" }}
      rowHeight={32}
      name={(flow) => (
        <span className="flex w-full items-baseline justify-between gap-3 max-[760px]:gap-2">
          {name(flow.id)}
          <span className="mono text-text-primary">
            {pctText(rowOf.get(flow.id)?.left)}
            <span className="sr-only">{` ${left.of}`}</span>
          </span>
        </span>
      )}
      end={(flow) => {
        const share = rowOf.get(flow.id)?.right ?? null;
        return share === null ? (
          <NoData reason={missing} />
        ) : (
          <>
            {pctText(share)}
            <span className="sr-only">{` ${right.of}`}</span>
          </>
        );
      }}
      tip={(flow) => tip(flow.id)}
    />
  );
}
