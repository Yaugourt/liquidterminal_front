"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3Dexs } from "@/services/hip3";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { DexTags } from "../../shared/DexTags";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { joinNames, ROLE_TEXT, rolesText } from "../labels";
import { sharedGroups, sharedRows, type SharedRow } from "../model";
import type { Hip3DexsRead } from "../read";

const pick = (answer: Hip3Dexs) => answer.addresses;
const EXPECTED = ["hyperliquid"] as const;
const NONE = <span className="text-text-secondary">None</span>;

/**
 * The addresses that serve more than one DEX, in any role (deployer, fee recipient, oracle updater, sub-deployer): one
 * address behind several DEXs points to one operator. Figures first (how many of the registry's addresses, and which
 * DEXs share the most), then one row per address.
 */
export function AddressesPanel({ read }: { read: Hip3DexsRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const data = read.data?.addresses.data ?? null;
  const rows = useMemo(() => (data ? sharedRows(data) : []), [data]);
  const groups = useMemo(() => sharedGroups(rows), [rows]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const list: FitColumn<SharedRow>[] = [
      { id: "address", header: "Address", width: track(176), need: 176, fold: 0, cell: (row) => <Wallet address={row.address} /> },
      { id: "role", header: "Role", width: track(150, true), need: 150, fold: 0, cell: (row) => rolesText(row.roles) },
      { id: "permissions", header: "Sub-deployer permissions", width: track(176, true), need: 176, fold: 1, cell: (row) => row.permissions ?? NONE },
      { id: "dexes", header: "DEXs", width: track(110), need: 110, fold: 0, cell: (row) => <DexTags dexes={row.dexes} /> },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [phone, boxWidth]);

  const tip = (row: SharedRow) => {
    const source = data?.rows.find((candidate) => candidate.address === row.address);
    return (
      <>
        <TipTitle>{rolesText(row.roles)}</TipTitle>
        {row.dexes.map((dex) => {
          const mine = source?.roles.filter((role) => role.dex === dex) ?? [];
          const permissions = mine.flatMap((role) => role.permissions);
          return (
            <TipLine key={dex}>
              <TipFigure label={dex} value={`${mine.map((role) => ROLE_TEXT[role.role]).join(", ")}${permissions.length > 0 ? `, ${formatCount(permissions.length)} permissions` : ""}`} />
            </TipLine>
          );
        })}
      </>
    );
  };

  return (
    <Panel
      id="hip3-dexs-addresses"
      title="Shared addresses"
      suffix="across DEXs"
      figures={
        data && (
          <Figures>
            <Figure label="Shared addresses" value={formatCount(rows.length)} sub={`of ${formatCount(data.distinct)} in the registry`} />
            {groups.slice(0, 3).map((group) => (
              <Figure key={group.dexes.join()} label={joinNames(group.dexes)} size="sm" value={formatCount(group.count)} sub={group.count === 1 ? "address in common" : "addresses in common"} />
            ))}
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "All roles of the registry" }, { label: "Permissions: what a sub-deployer may do" }]} />}
      capture={{ filename: "hip3-shared-addresses", claim: data && groups[0] ? `${formatCount(rows.length)} of the ${formatCount(data.distinct)} addresses in the HIP-3 registry serve more than one DEX; ${joinNames(groups[0].dexes)} share ${formatCount(groups[0].count)} of them.` : undefined }}
      emptyLabel="No address serves more than one DEX"
      skeletonSize={6}
      reserveHeight={220}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.address}
          title="Shared addresses"
          description="Addresses that serve more than one HIP-3 DEX, with their role."
          card={(row) => (
            <PhoneCard
              head={<Wallet address={row.address} />}
              values={[<CardValue key="r" label="Role" value={rolesText(row.roles)} words />, <CardValue key="p" label="Permissions" value={row.permissions ?? "None"} words />, <CardValue key="d" label="DEXs" value={<DexTags dexes={row.dexes} />} words />]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Addresses that serve more than one DEX" columns={columns} rows={rows} rowId={(row) => row.address} rowHeight={38} rowTip={tip} captureRows={8} emptyLabel="No address" />
        </div>
      )}
    </Panel>
  );
}
