"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { HypeBlock, SupplyLaunch } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { countText, dayText, hypeText, plural, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowsChart } from "../../shared/RowsChart";
import { Twin, useTwinPart } from "../../shared/Twin";
import { LAUNCH_COLUMNS } from "../columns";
import { keptWallets, LAUNCH_STATE, launchRows, TITLE } from "../model";

/** Of the wallets of each size at launch, how many kept nothing, a part, the same, or more. */
export function LaunchStatesChart({ data }: { data: SupplyLaunch }) {
  const rows = launchRows(data);
  return (
    <RowsChart
      label="Wallets of the launch by the size of their launch balance, and what is left of it now"
      max={1}
      rowHeight={46}
      rows={rows.map((row) => ({
        id: String(row.minHype),
        label: row.range,
        sub: plural(row.wallets, "wallet"),
        bars: [LAUNCH_STATE.map((state) => ({ value: row.states[state.id].wallets / row.wallets, ink: state.ink }))],
        values: [`${shareText(keptWallets(row.states) / row.wallets)} kept 90% or more`],
      }))}
      tip={(i) => (
        <>
          <TipTitle>{`${rows[i].range} HYPE at launch, ${plural(rows[i].wallets, "wallet")}`}</TipTitle>
          {LAUNCH_STATE.map((state) => (
            <TipLine key={state.id}>
              <TipFigure label={state.label} value={`${countText(rows[i].states[state.id].wallets)}, ${shareText(rows[i].states[state.id].wallets / rows[i].wallets)}`} />
            </TipLine>
          ))}
        </>
      )}
    />
  );
}

/** How many wallets were checked and which were not, with their amount. */
export const launchCoverage = (data: SupplyLaunch) =>
  `${countText(data.checked)} of the ${plural(data.recipients, "launch wallet")} checked${data.leftOut.length > 0 ? `; ${data.leftOut.length} left out, not counted as wallets: ${data.leftOut.map((row) => `${truncateAddress(row.address)}, ${hypeText(row.launchHype)}`).join("; ")}` : ""}`;

/** The wallets of the launch distribution, then and now, by the size of what they got. */
export function LaunchPanel({ block, state }: { block: HypeBlock<SupplyLaunch> | null; state: HypePanelProps }) {
  const part = useTwinPart("chart");
  const data = block?.data;
  const t = data?.totals;
  const one = data?.largestNow;
  return (
    <Panel
      id="supply-launch"
      title={TITLE.launch[part]}
      suffix="spot plus staked"
      {...state}
      capture={{ filename: "hype-launch-wallets-now" }}
      figures={
        data && t ? (
          <Figs>
            <Fig lead label="They hold now, HYPE" value={hypeText(t.hype)} sub={`of ${hypeText(t.launchHype)} at launch`} />
            <Fig label="Under 1% left" value={shareText(t.states.none.wallets / data.checked)} sub={plural(t.states.none.wallets, "wallet")} />
            <Fig label="Kept 90% of it or more" value={shareText(keptWallets(t.states) / data.checked)} sub={plural(keptWallets(t.states), "wallet")} />
          </Figs>
        ) : null
      }
      legend={
        data ? (
          <>
            {part === "chart" && LAUNCH_STATE.map((one) => <Key key={one.id} ink={one.ink}>{one.label}</Key>)}
            <Key>Moved is not sold: HYPE sent to HyperEVM or to another wallet of the same owner is not seen here</Key>
            <Key>{launchCoverage(data)}</Key>
            <Key>Launch balances: list of a public block explorer</Key>
            {one && one.hype / data.totals.hype > 0.25 && <Key>{`One wallet, ${truncateAddress(one.address)}, holds ${hypeText(one.hype)} of what is left`}</Key>}
            <ReadNotes block={block} />
          </>
        ) : undefined
      }
      skeleton="block"
      reserveHeight={280}
    >
      {data && <Twin part={part} chart={<LaunchStatesChart data={data} />} table={<FoldTable caption={`The launch wallets by launch balance, lists of ${block?.readAt ? dayText(block.readAt) : ""}`} columns={LAUNCH_COLUMNS} rows={launchRows(data)} rowId={(row) => String(row.minHype)} rowHeight={38} />} />}
    </Panel>
  );
}
