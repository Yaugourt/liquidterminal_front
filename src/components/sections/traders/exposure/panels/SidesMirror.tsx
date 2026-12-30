"use client";

import type { ReactNode } from "react";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { countText, pctText, usdText } from "../../shared/labels";
import type { SideLine } from "../model";

/** Shorts to the left, longs to the right, on one scale: the mirror of the page, whatever a row stands for. */
export function SidesMirror({ lines, head, caption, height, name, countOf }: { lines: readonly SideLine[]; head: string; caption: string; height: number; name?: (line: SideLine) => ReactNode; countOf?: string }) {
  const byId = new Map(lines.map((line) => [line.id, line]));
  const total = lines.reduce((sum, line) => sum + line.long + line.short, 0);
  return (
    <FlowBars
      height={height}
      rows={lines.map((line) => ({ id: line.id, sold: line.short, bought: line.long }))}
      caption={caption}
      name={(row) => {
        const line = byId.get(row.id);
        return line ? (name?.(line) ?? line.label) : null;
      }}
      words={{ name: head, left: "Short", right: "Long", end: "Value" }}
      tones={{ left: "bg-down", right: "bg-up" }}
      end={(row) => usdText(row.sold + row.bought)}
      tip={(row) => {
        const line = byId.get(row.id);
        if (!line) return null;
        const value = line.long + line.short;
        return (
          <>
            <TipTitle>{line.label}</TipTitle>
            <TipLine>
              <TipFigure label="Long" value={usdText(line.long)} tone="up" />
              <TipFigure label="Short" value={usdText(line.short)} tone="down" />
              <TipFigure label="Long share" value={pctText(value > 0 ? line.long / value : null)} />
            </TipLine>
            <TipLine>
              <TipFigure label="Of the value read" value={pctText(total > 0 ? value / total : null)} />
              {countOf && <TipFigure label={countOf} value={countText(line.count)} />}
            </TipLine>
          </>
        );
      }}
    />
  );
}
