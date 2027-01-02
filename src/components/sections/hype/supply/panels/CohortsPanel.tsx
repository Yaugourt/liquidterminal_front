"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, SupplyCohorts } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { countText, hypeText, shareText, stampText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowsChart } from "../../shared/RowsChart";
import { Twin, useTwinPart } from "../../shared/Twin";
import { COHORT_COLUMNS, cohortRows, GAP_COLUMNS, gapRows } from "../columns";
import { COHORT, TITLE } from "../model";

/** For each size of holder, its part of the addresses beside its part of the HYPE. */
export function CohortsChart({ data }: { data: SupplyCohorts }) {
  const rows = cohortRows(data);
  return (
    <RowsChart
      label="Holders of HYPE by size: share of the addresses and share of the HYPE they hold"
      max={1}
      rowHeight={50}
      rows={rows.map((row) => ({ id: row.key, label: COHORT[row.key], sub: `${row.range} HYPE`, bars: [[{ value: row.holders / data.holders, ink: "grey" }], [{ value: row.shareOfHeld, ink: "blue" }]], values: [shareText(row.holders / data.holders), shareText(row.shareOfHeld)] }))}
      tip={(i) => (
        <>
          <TipTitle>{`${COHORT[rows[i].key]}, ${rows[i].range} HYPE`}</TipTitle>
          <TipLine><TipFigure label="Addresses" value={`${countText(rows[i].holders)}, ${shareText(rows[i].holders / data.holders)}`} /></TipLine>
          <TipLine><TipFigure label="HYPE" value={`${hypeText(rows[i].hype)}, ${shareText(rows[i].shareOfHeld)}`} /></TipLine>
        </>
      )}
    />
  );
}

export function CohortsPanel({ block, state }: { block: HypeBlock<SupplyCohorts> | null; state: HypePanelProps }) {
  const part = useTwinPart("table");
  const d = block?.data;
  const r = d?.reconciliation;
  return (
    <Panel
      id="supply-cohorts"
      title={TITLE.cohorts[part]}
      suffix="spot plus staked"
      {...state}
      capture={{ filename: "hype-holders-by-size" }}
      figures={d ? <Figs><Fig lead label="Addresses" value={countText(d.holders)} sub={`hold ${hypeText(d.heldHype)} HYPE`} /></Figs> : null}
      legend={<>{part === "chart" && <><Key ink="grey">Share of the addresses</Key><Key ink="blue">Share of the HYPE</Key></>}<Key>List of a public block explorer</Key>{r && part === "table" && <span data-capture-hide><Key>{`Supply read ${stampText(r.supplyReadAt)}, holders ${stampText(r.holdersReadAt)}`}</Key></span>}{!r && <ReadNotes block={block} />}</>}
      skeletonSize={8}
      reserveHeight={360}
    >
      {d && (
        <Twin
          part={part}
          chart={<CohortsChart data={d} />}
          table={
            <div className="space-y-6">
              <FoldTable caption="Holders of HYPE by size" columns={COHORT_COLUMNS} rows={cohortRows(d)} rowId={(row) => row.key} rowHeight={38} />
              {/* The image holds one of the two tables whole: with both, the last class of holders was left out. */}
              {r && <div data-capture-hide><FoldTable caption="Supply against the listed holders" columns={GAP_COLUMNS} rows={gapRows(r)} rowId={(row) => row.label} /></div>}
            </div>
          }
        />
      )}
    </Panel>
  );
}
