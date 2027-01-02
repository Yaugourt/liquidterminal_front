"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, SupplyStaking } from "@/services/hype";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { Address, Fig, Figs, PartsBar, ReadNotes, sectionDoor, Val } from "../../shared/bits";
import { FoldTable, RowName, type FoldColumn } from "../../shared/FoldTable";
import { hypeText, shareText } from "../../shared/format";
import { Key, Swatch, type InkId } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";

interface DelegationRow {
  label: string;
  ink: InkId;
  value: SupplyStaking["assistanceFundDelegated"];
}
const COLUMNS: readonly FoldColumn<DelegationRow>[] = [
  { id: "address", header: "Address outside the circulating supply", width: "minmax(0,1fr)", cell: (row) => <RowName mark={<Swatch ink={row.ink} />} sub={row.value && <Address address={row.value.address} />}>{row.label}</RowName> },
  { id: "hype", header: "Staked, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => (row.value ? hypeText(row.value.hype) : <NoData reason="Its delegations were not read" />) },
];

export function StakingPanel({ block, state }: { block: HypeBlock<SupplyStaking> | null; state: HypePanelProps }) {
  const d = block?.data;
  return (
    <Panel
      id="supply-staking"
      title="Staking"
      suffix="HYPE"
      {...state}
      capture={{ filename: "hype-staked-supply" }}
      figures={
        d ? (
          <Figs>
            <Fig lead label="Staked" value={hypeText(d.stakedHype)} sub={`with ${d.validators.active} active validators of ${d.validators.total}`} />
            <Fig label="Reward a year, estimate" value={<Val text={shareText(d.rewardYearEstimate)} reason="Hyperliquid gives no rate" />} sub="by Hyperliquid, before the commission" />
          </Figs>
        ) : null
      }
      legend={<><Key>Share of the total supply, not of the circulating one</Key><ReadNotes block={block} /></>}
      door={sectionDoor("validators")}
      reserveHeight={180}
    >
      {d && (
        <div className="space-y-6">
          {d.shareOfTotalSupply !== null && <PartsBar left={<><b className="mono mr-1 font-medium text-text-primary">{shareText(d.shareOfTotalSupply)}</b> of total supply staked</>} right={<>not staked <b className="mono mr-1 font-medium text-text-primary">{shareText(1 - d.shareOfTotalSupply)}</b></>} share={d.shareOfTotalSupply} ink="indigo" />}
          <FoldTable caption="Staking of the addresses outside the circulating supply" columns={COLUMNS} rowId={(row) => row.label} rowHeight={38} rows={[{ label: "Non-circulating address", ink: "grey", value: d.nonCirculatingAddressDelegated }, { label: "Assistance Fund", ink: "violet", value: d.assistanceFundDelegated }]} />
        </div>
      )}
    </Panel>
  );
}
