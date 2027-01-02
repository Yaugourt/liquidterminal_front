"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { HypeBlock, SupplyTopHolders } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { hypeText, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowsChart } from "../../shared/RowsChart";
import { Twin, useTwinPart } from "../../shared/Twin";
import { holderBarColumns } from "../columns";
import { ROLE, TITLE } from "../model";

/** The balance of each of the largest holders, the part they stake first. */
export function StakedHoldersChart({ data }: { data: SupplyTopHolders }) {
  const { rows } = data;
  return (
    <RowsChart
      label="The largest holders of HYPE: what each stakes and what it does not"
      rowHeight={38}
      rows={rows.map((row) => ({
        id: row.address,
        label: <span className="mono text-[12px]">{truncateAddress(row.address)}</span>,
        sub: row.role ? ROLE[row.role] : undefined,
        bars: [[{ value: row.stakedHype, ink: "indigo" }, { value: Math.max(0, row.hype - row.stakedHype), ink: "grey" }]],
        values: [hypeText(row.hype)],
      }))}
      tip={(i) => (
        <>
          <TipTitle>{`${rows[i].rank}. ${rows[i].role ? ROLE[rows[i].role] : truncateAddress(rows[i].address)}`}</TipTitle>
          <TipLine><TipFigure label="Staked" value={`${hypeText(rows[i].stakedHype)}, ${shareText(rows[i].stakedHype / rows[i].hype)}`} /></TipLine>
          <TipLine><TipFigure label="Not staked" value={hypeText(Math.max(0, rows[i].hype - rows[i].stakedHype))} /></TipLine>
        </>
      )}
    />
  );
}

export function TopHoldersPanel({ block, state }: { block: HypeBlock<SupplyTopHolders> | null; state: HypePanelProps }) {
  const part = useTwinPart("table");
  const d = block?.data;
  const chart = part === "chart";
  const [held, staked] = d ? [d.rows.reduce((sum, row) => sum + row.hype, 0), d.rows.reduce((sum, row) => sum + row.stakedHype, 0)] : [0, 0];
  const stakers = d?.rows.filter((row) => row.stakedHype / row.hype > 0.5).length ?? 0;
  return (
    <Panel
      id="supply-top-holders"
      title={TITLE.topHolders[part]}
      suffix={d ? `top ${d.rows.length}` : undefined}
      {...state}
      capture={{ filename: "hype-largest-holders" }}
      figures={
        d && chart ? (
          <Figs>
            <Fig lead label="They stake" value={shareText(staked / held)} sub={`${hypeText(staked)} of the ${hypeText(held)} HYPE they hold`} />
            <Fig label="Stake more than half" value={`${stakers} of ${d.rows.length}`} />
          </Figs>
        ) : undefined
      }
      legend={
        <>
          {chart && <><Key ink="indigo">Staked</Key><Key ink="grey">Not staked</Key></>}
          <Key>Spot plus staked, by address, from a public block explorer</Key>
          <ReadNotes block={block} />
        </>
      }
      skeletonSize={10}
      reserveHeight={400}
    >
      {d && <Twin part={part} chart={<StakedHoldersChart data={d} />} table={<FoldTable caption="Largest holders of HYPE" columns={holderBarColumns(Math.max(1, ...d.rows.map((row) => row.hype)))} rows={d.rows} rowId={(row) => row.address} rowHeight={38} />} />}
    </Panel>
  );
}
