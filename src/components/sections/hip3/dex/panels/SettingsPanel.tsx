"use client";

import { useMemo, type ReactNode } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { compactCount, formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3DexPage, Hip3DexRoles } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlocksPanel } from "../../../perpetuals/shared/useBlocksPanel";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { feeScaleText, permissionText } from "../../dexs/labels";
import { DexTags } from "../../shared/DexTags";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { pctText } from "../../shared/labels";
import { CollateralValue } from "../../shared/CollateralValue";
import { growthWords } from "../model";
import type { Hip3DexPageRead } from "../read";

/** The permissions of a sub-deployer in one short line: all of them up to three, else the first two and how many more (the whole list is in the row's tip). */
const permissionSummary = (permissions: readonly string[]): string => {
  const names = permissions.map(permissionText);
  if (names.length <= 3) return names.join(", ");
  return `${formatCount(names.length)} permissions: ${names.slice(0, 2).join(", ")} and ${formatCount(names.length - 2)} more`;
};

const pick = (answer: Hip3DexPage) => [answer.settings, answer.roles];
const EXPECTED = ["hyperliquid"] as const;

/** One line of a list of facts: the name at the left, its value at the right. */
function Fact({ label, value, title }: { label: string; value: ReactNode; title?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-border-subtle py-1.5 first:border-t-0 first:pt-0">
      <dt className="shrink-0 text-[13px] leading-5 text-text-secondary" title={title}>
        {label}
      </dt>
      <dd className="mono min-w-0 text-right text-[14px] leading-5">{value}</dd>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0">
      <h3 className="mb-2 text-[12px] font-medium leading-4 text-text-secondary">{title}</h3>
      <dl>{children}</dl>
    </section>
  );
}

/** A row of the roles table: who holds it, and what that address was given. */
interface RoleLine {
  id: string;
  role: string;
  address: string | null;
  permissions: readonly string[] | null;
  alsoOn: readonly string[];
}

function roleLines(roles: Hip3DexRoles): RoleLine[] {
  const held = (id: string, role: string, holder: Hip3DexRoles["deployer"]): RoleLine => ({ id, role, address: holder?.address ?? null, permissions: null, alsoOn: holder?.alsoOn ?? [] });
  return [
    held("deployer", "Deployer", roles.deployer),
    held("feeRecipient", "Fee recipient", roles.feeRecipient),
    held("oracleUpdater", "Oracle updater", roles.oracleUpdater),
    ...roles.subDeployers.map((holder) => ({ id: `sub-${holder.address}`, role: "Sub-deployer", address: holder.address, permissions: holder.permissions, alsoOn: holder.alsoOn })),
  ];
}

/**
 * What the deployer set on the DEX and who holds each role. The facts are two short lists (settings, limits); the roles
 * are a table with one row per role and per sub-deployer. A role nobody holds says "None set" (a fact), unless the roles
 * are not read yet (a dash). Permissions and the other DEXs an address serves are folded where the box is narrow and stay
 * in the row's tip.
 */
export function SettingsPanel({ read, dex }: { read: Hip3DexPageRead; dex: string }) {
  const phone = useIsPhone();
  const state = useBlocksPanel(read, pick, EXPECTED);
  const answer = read.data;
  const settings = answer?.settings.data ?? null;
  const roles = answer?.roles.data ?? null;
  const caps = answer?.caps.data ?? null;
  const limitsOff = answer?.settings.reasons.includes("HIP3_LIMITS_OFF") ?? false;
  const noRegistry = answer?.settings.reasons.includes("HIP3_REGISTRY_NO_COPY") ?? false;
  const notRead = answer?.roles.reasons.includes("HIP3_ROLES_NOT_READ") ?? false;
  const lines = useMemo(() => (roles ? roleLines(roles) : []), [roles]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const none = () => (notRead ? <NoData reason="The roles of this DEX are not read yet" /> : <span className="text-text-secondary">None set</span>);
  const permissionsText = (line: RoleLine) => (line.permissions === null ? null : permissionSummary(line.permissions));

  const columns = useMemo(() => {
    const list: FitColumn<RoleLine>[] = [
      { id: "role", header: "Role", width: track(112), need: 112, fold: 0, cell: (line) => line.role },
      { id: "address", header: "Address", width: track(176), need: 176, fold: 0, cell: (line) => (line.address === null ? none() : <Wallet address={line.address} />) },
      { id: "permissions", header: "Permissions", width: "minmax(120px,1fr)", need: 160, fold: 2, cell: (line) => { const text = permissionsText(line); return text === null ? (line.address === null ? <NoData reason="No address holds this role" /> : <span className="text-text-tertiary">Whole role</span>) : <span className="block truncate" title={(line.permissions ?? []).map(permissionText).join(", ")}>{text}</span>; } },
      { id: "also", header: "Also on", width: track(96), need: 96, fold: 1, cell: (line) => (line.alsoOn.length === 0 ? line.address === null ? <NoData reason="No address holds this role" /> : <span className="text-text-tertiary">Only this DEX</span> : <DexTags dexes={line.alsoOn} />) },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, boxWidth, notRead, lines]);

  if (!settings && !roles) return null;
  const tip = (line: RoleLine) => (
    <>
      <TipTitle>{line.role}</TipTitle>
      {line.permissions !== null && line.permissions.length > 0 && (
        <TipLine>
          <TipFigure label="Permissions" value={line.permissions.map(permissionText).join(", ")} />
        </TipLine>
      )}
      {line.alsoOn.length > 0 && (
        <TipLine>
          <TipFigure label="Also on" value={line.alsoOn.join(", ")} />
        </TipLine>
      )}
    </>
  );
  const growth = settings ? growthWords(settings) : null;
  const capReason = limitsOff ? "The open interest ceilings are switched off" : "The ceilings of this DEX are not read";
  const claim = roles?.deployer ? `${dex} is deployed by one address${roles.subDeployers.length > 0 ? ` with ${formatCount(roles.subDeployers.length)} sub-deployers` : ""}${roles.deployer.alsoOn.length > 0 ? `, which also runs ${roles.deployer.alsoOn.join(", ")}` : ""}.` : undefined;

  return (
    <Panel
      id="hip3-dex-settings"
      title="Settings and roles"
      capture={{ filename: `hip3-dex-${dex}-settings`, claim }}
      legend={<Legend items={[{ label: "Read from Hyperliquid" }, ...(settings?.szCapPerPerp != null ? [{ label: "Size cap: as Hyperliquid reports it, its unit is not stated" }] : [])]} />}
      emptyLabel="No setting read"
      skeletonSize={6}
      reserveHeight={260}
      {...state}
    >
      <div className="flex flex-col gap-6">
        {settings && (
          <div className="grid grid-cols-2 gap-x-10 gap-y-6 max-[1100px]:grid-cols-1">
            <Group title="Settings">
              <Fact label="Collateral" value={<CollateralValue collateral={settings.collateral} />} />
              <Fact label="Growth mode" value={settings.growth === null || settings.growth.share === null ? <NoData reason="The growth mode of the markets is not read" /> : `${pctText(settings.growth.share)}${growth ? `, ${growth}` : ""}`} title={settings.growth?.basis === "listed" ? "Counted over the listed markets, none is live" : "Counted over the live markets"} />
              <Fact label="Fee scale" value={settings.feeScale === null || feeScaleText(settings.feeScale) === null ? <NoData reason="The fee scale of the markets is not read" /> : `${feeScaleText(settings.feeScale)}${settings.feeScale.atOne > 0 ? `, 1.0 on ${formatCount(settings.feeScale.atOne)} live` : ""}`} />
              <Fact label="Margin modes" value={settings.marginModes.length === 0 ? <NoData reason="The margin modes are not read" /> : settings.marginModes.map((mode) => `${mode.mode ?? "none set"} ${formatCount(mode.markets)}`).join(", ")} />
              <Fact label="Funding multipliers" value={settings.fundingMultipliers === null ? <NoData reason="The funding multipliers are not read" /> : settings.fundingMultipliers.length === 0 ? "None" : settings.fundingMultipliers.map((entry) => `${entry.value} on ${formatCount(entry.markets)}`).join(", ")} />
            </Group>
            <Group title="Limits">
              <Fact label="DEX cap" value={caps?.dex == null ? <NoData reason={capReason} /> : formatUsdFigure(caps.dex.totalUsd)} />
              <Fact label="Size cap per perp" value={settings.szCapPerPerp === null ? <NoData reason={capReason} /> : compactCount(settings.szCapPerPerp)} title={settings.szCapPerPerp === null ? "As Hyperliquid reports it; its unit is not stated" : `${formatCount(settings.szCapPerPerp)}, as Hyperliquid reports it; its unit is not stated`} />
              <Fact label="Max transfer" value={settings.maxTransferUsd === null ? <NoData reason={capReason} /> : formatUsdFigure(settings.maxTransferUsd)} />
              <Fact label="Markets with a cap" value={settings.marketsWithCap === null ? <NoData reason="The caps of the markets are not read" /> : `${formatCount(settings.marketsWithCap)} of ${formatCount(settings.marketsListed)}`} />
              <Fact label="Net deposit" value={settings.netDepositUsd === null ? <NoData reason={noRegistry ? "The registry copy is missing: the net deposit is not read" : "The net deposit is not read"} /> : formatUsdFigure(settings.netDepositUsd)} />
            </Group>
          </div>
        )}
        {roles &&
          (phone ? (
            <PhoneCards
              rows={lines}
              rowId={(line) => line.id}
              title={`Roles on ${dex}`}
              description="Who holds each role of the DEX, and what each sub-deployer was given."
              card={(line) => (
                <PhoneCard
                  head={
                    <>
                      <b className="font-semibold">{line.role}</b>
                      {line.address === null ? none() : <Wallet address={line.address} />}
                    </>
                  }
                  values={[<CardValue key="p" label="Permissions" words value={permissionsText(line) ?? (line.address === null ? <NoData reason="No address holds this role" /> : "Whole role")} />, <CardValue key="a" label="Also on" words value={line.alsoOn.length === 0 ? (line.address === null ? <NoData reason="No address holds this role" /> : "Only this DEX") : line.alsoOn.join(", ")} />]}
                />
              )}
            />
          ) : (
            <div ref={boxRef} className="min-w-0">
              <DataTable caption={`Roles on ${dex}`} columns={columns} rows={lines} rowId={(line) => line.id} rowHeight={32} rowTip={tip} captureRows={8} pageSize={10} />
            </div>
          ))}
      </div>
    </Panel>
  );
}
