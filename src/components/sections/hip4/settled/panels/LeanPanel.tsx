"use client";

import { useState } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Settled } from "@/services/hip4";
import { pctText } from "../../../hip3/shared/labels";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { leanRows, MIN_WINDOW_RESULTS } from "../charts-model";
import { KIND_CLASS, KIND_TEXT, resultsText } from "../labels";
import type { Hip4SettledRead } from "../read";
import { groupRows, nameCell, type Grouping } from "./BreakdownPanel";

const pick = (answer: Hip4Settled) => answer.breakdown;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;

const GROUPINGS: ReadonlyArray<{ value: Grouping; label: string }> = [
  { value: "deployer", label: "Deployer" },
  { value: "category", label: "Category" },
];

/**
 * Which way the results of each group go: its share of No to the left, of Yes to the right, on one scale, with the count
 * of results beside the name. A group with few results is marked, and one with none is named in the legend. It reads the
 * block of the Breakdown table, so it asks for nothing of its own.
 */
export function LeanPanel({ read }: { read: Hip4SettledRead }) {
  const [grouping, setGrouping] = useState<Grouping>("deployer");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.breakdown.data ?? null;
  const { rows, none } = leanRows(data ? groupRows(data, grouping) : []);
  const rowOf = new Map(rows.map((row) => [row.id, row]));
  const lead = rows[0];
  const few = rows.some((row) => row.few);
  const fractions = rows.reduce((sum, row) => sum + row.fraction, 0);

  return (
    <Panel
      id="hip4-settled-lean"
      title="Yes against No"
      suffix={`by ${grouping}, every result held`}
      control={<PanelSegment label="Group the shares by" options={GROUPINGS} value={grouping} onChange={setGrouping} />}
      capture={{
        filename: `hip4-yes-against-no-by-${grouping}`,
        claim: lead ? `${lead.name}: ${pctText(lead.yesShare)} Yes and ${pctText(lead.noShare)} No, over ${resultsText(lead.results)}.` : undefined,
      }}
      legend={
        <Legend>
          <span>Share of the results of each group, its count beside its name</span>
          {few && <span>{`few: under ${MIN_WINDOW_RESULTS} results, one market moves a share by several points`}</span>}
          {fractions > 0 && <span>{`${formatCount(fractions)} settled to a fraction: counted, in neither bar`}</span>}
          {none.length > 0 && <span>{`No result held: ${none.map((row) => row.name).join(", ")}`}</span>}
        </Legend>
      }
      skeletonSize={4}
      reserveHeight={180}
      emptyLabel="No result held"
      {...state}
      status={data !== null && rows.length === 0 ? "empty" : state.status}
    >
      {rows.length > 0 && (
        <FlowBars
          rows={rows.map((row) => ({ id: row.id, sold: row.noShare, bought: row.yesShare }))}
          caption={`Share of the results settled to No and to Yes, by ${grouping}`}
          words={{ name: grouping === "deployer" ? "Deployer, results" : "Category, results", left: KIND_TEXT.no, right: KIND_TEXT.yes, end: "" }}
          tones={{ left: KIND_CLASS.no.swatch, right: KIND_CLASS.yes.swatch }}
          rowHeight={32}
          name={(flow) => {
            const row = rowOf.get(flow.id);
            if (!row) return null;
            return (
              <span className="flex w-full items-baseline justify-between gap-3 max-[760px]:gap-2">
                <span className="flex min-w-0 items-baseline gap-1.5">
                  {nameCell(row)}
                  <span className="mono shrink-0 whitespace-nowrap text-[12px] text-text-secondary">{`${formatCount(row.results)}${row.few ? " few" : ""}`}</span>
                </span>
                <span className="mono text-text-primary">
                  {pctText(row.noShare)}
                  <span className="sr-only"> No</span>
                </span>
              </span>
            );
          }}
          end={(flow) => (
            <>
              {pctText(rowOf.get(flow.id)?.yesShare)}
              <span className="sr-only"> Yes</span>
            </>
          )}
          tip={(flow) => {
            const row = rowOf.get(flow.id);
            if (!row) return null;
            return (
              <>
                <TipTitle>{`${row.name}, ${resultsText(row.results)}`}</TipTitle>
                <TipLine>
                  <TipFigure label={KIND_TEXT.yes} value={formatCount(row.yes)} />
                  <TipFigure label={KIND_TEXT.no} value={formatCount(row.no)} />
                  <TipFigure label={KIND_TEXT.fraction} value={formatCount(row.fraction)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
