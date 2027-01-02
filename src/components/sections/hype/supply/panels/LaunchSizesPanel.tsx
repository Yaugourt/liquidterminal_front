"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, SupplyLaunch } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { countText, hypeText, plural, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowsChart } from "../../shared/RowsChart";
import { launchRows } from "../model";

/** How the launch distribution was shared: for each size of balance, its part of the wallets and its part of the HYPE. */
export function LaunchSizesPanel({ block, state }: { block: HypeBlock<SupplyLaunch> | null; state: HypePanelProps }) {
  const data = block?.data;
  const rows = data ? launchRows(data) : [];
  const [wallets, hype] = [data?.checked ?? 1, data?.totals.launchHype ?? 1];
  const large = rows.filter((row) => row.minHype >= 10_000);
  const sum = (of: (row: (typeof rows)[number]) => number) => large.reduce((total, row) => total + of(row), 0);
  return (
    <Panel
      id="supply-launch-sizes"
      title="Was the launch shared widely?"
      suffix="balances at launch"
      {...state}
      capture={{ filename: "hype-launch-by-size" }}
      figures={
        data ? (
          <Figs>
            <Fig lead label="Average at launch, HYPE" value={hypeText(hype / wallets)} sub={`${plural(data.checked, "wallet")}, ${hypeText(hype)} in all`} />
            <Fig label="Wallets with 10K or more" value={shareText(sum((row) => row.wallets) / wallets)} sub={`got ${shareText(sum((row) => row.launchHype) / hype)} of the HYPE`} />
          </Figs>
        ) : null
      }
      legend={
        <>
          <Key ink="grey">Share of the wallets</Key>
          <Key ink="blue">Share of the HYPE</Key>
          <Key>Without the two launch balances left out</Key>
          <Key>Launch balances: list of a public block explorer</Key>
          <ReadNotes block={block} />
        </>
      }
      skeleton="block"
      reserveHeight={280}
    >
      {data && (
        <RowsChart
          label="The launch distribution by the size of the balance: share of the wallets and share of the HYPE"
          rowHeight={46}
          rows={rows.map((row) => ({ id: String(row.minHype), label: row.range, sub: "HYPE at launch", bars: [[{ value: row.wallets / wallets, ink: "grey" }], [{ value: row.launchHype / hype, ink: "blue" }]], values: [shareText(row.wallets / wallets), shareText(row.launchHype / hype)] }))}
          tip={(i) => (
            <>
              <TipTitle>{`${rows[i].range} HYPE at launch`}</TipTitle>
              <TipLine><TipFigure label="Wallets" value={`${countText(rows[i].wallets)}, ${shareText(rows[i].wallets / wallets)}`} /></TipLine>
              <TipLine><TipFigure label="HYPE" value={`${hypeText(rows[i].launchHype)}, ${shareText(rows[i].launchHype / hype)}`} /></TipLine>
            </>
          )}
        />
      )}
    </Panel>
  );
}
