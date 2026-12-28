"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, SupplyCohorts } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { countText, hypeText, stampText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { COHORT_COLUMNS, cohortRows, GAP_COLUMNS, gapRows } from "../columns";

export function CohortsPanel({ block, state }: { block: HypeBlock<SupplyCohorts> | null; state: HypePanelProps }) {
  const d = block?.data;
  const r = d?.reconciliation;
  return (
    <Panel
      id="supply-cohorts"
      title="Holders by size"
      suffix="spot plus staked"
      {...state}
      capture={{ filename: "hype-holders-by-size" }}
      figures={d ? <Figs><Fig lead label="Addresses" value={countText(d.holders)} sub={`hold ${hypeText(d.heldHype)} HYPE`} /></Figs> : null}
      legend={<><Key>List of a public block explorer</Key>{r && <Key>{`Supply read ${stampText(r.supplyReadAt)}, holders ${stampText(r.holdersReadAt)}`}</Key>}{!r && <ReadNotes block={block} />}</>}
      skeletonSize={8}
      reserveHeight={360}
    >
      {d && (
        <div className="space-y-6">
          <FoldTable caption="Holders of HYPE by size" columns={COHORT_COLUMNS} rows={cohortRows(d)} rowId={(row) => row.key} rowHeight={38} />
          {r && <FoldTable caption="Supply against the listed holders" columns={GAP_COLUMNS} rows={gapRows(r)} rowId={(row) => row.label} />}
        </div>
      )}
    </Panel>
  );
}
