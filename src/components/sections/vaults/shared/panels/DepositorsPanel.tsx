"use client";

import { Panel } from "@/components/socle/Panel";
import type { Depositors } from "@/services/vaults";
import { Fig, Figs, ReadNotes, Val } from "../bits";
import { depositorBarColumns, listText } from "../columns";
import { FoldTable } from "../FoldTable";
import { countText, plural, shareText, signedUsdText, usdText } from "../format";
import { Key } from "../ink";
import type { PanelOf } from "../panel";

/** The depositors with a balance that Hyperliquid lists. When the list is not complete no count of depositors is written. */
export function DepositorsPanel({ block, state, of }: PanelOf<Depositors> & { of: string }) {
  const data = block?.data ?? null;
  const topTen = data && data.listedUsd > 0 ? data.topTenUsd / data.listedUsd : null;
  return (
    <Panel
      id="vault-depositors"
      title="Depositors"
      suffix={data ? listText(data) : undefined}
      {...state}
      status={data && data.rows.length === 0 ? "empty" : state.status}
      emptyLabel="No depositor with a balance"
      skeletonSize={10}
      figures={
        data &&
        data.rows.length > 0 && (
          <Figs>
            <Fig lead label="Listed" value={countText(data.listed)} sub={data.leaderIncluded ? "leader included" : "with a balance"} />
            <Fig label="Their value" value={usdText(data.listedUsd)} sub={data.listedShare === null || data.complete ? undefined : `${shareText(data.listedShare)} of ${of}`} />
            {data.listed > 10 && <Fig label="Top 10 of the list" value={<Val text={shareText(topTen)} reason="The list holds no value" />} sub={usdText(data.topTenUsd)} />}
            <Fig label="Gain since entry" value={signedUsdText(data.gainSinceEntryUsd)} sub="of the rows listed" />
            <Fig label="Still locked" value={countText(data.stillLocked)} sub={`of ${plural(data.listed, "row")}`} />
          </Figs>
        )
      }
      legend={
        data && (
          <>
            <Key>Addresses, never names</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {data && <FoldTable caption="Depositors listed" columns={depositorBarColumns({ of, readAt: block?.readAt ?? 0, max: Math.max(1, ...data.rows.map((row) => row.valueUsd)) })} rows={data.rows} rowId={(row) => row.address} pageSize={10} />}
    </Panel>
  );
}
