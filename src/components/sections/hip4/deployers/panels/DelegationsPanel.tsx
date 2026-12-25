"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Deployers, Hip4DeployersDelegations } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { deployerLabel, DeployerName } from "../../shared/DeployerName";
import { Dash, WHOLE_IN_IMAGE, Words } from "../../shared/cells";
import { gapText, permissionText, plural, WHY } from "../labels";
import { delegationLines, linesThatDiffer, type DelegationLine } from "../model";
import type { Hip4DeployersRead } from "../read";

const pick = (answer: Hip4Deployers) => answer.delegations;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4DeployersDelegations) => data.rows.length === 0;

/** Why a line has nothing to say about its rights. */
const whyNot = (line: DelegationLine) => (line.distinct === null ? WHY.delegations : WHY.noAddress);
/** The addresses of a line, for the tip of its count. */
const addressesOf = (line: DelegationLine) => [...new Set(Object.values(line.holders ?? {}).flat())];

const countCell = (line: DelegationLine) => (line.distinct === null ? <Dash why={WHY.delegations} /> : <span title={addressesOf(line).join(", ") || undefined}>{formatCount(line.distinct)}</span>);

const everyText = (line: DelegationLine, permissions: number): string =>
  line.gaps.length === 0 ? "Every permission" : `${formatCount(line.heldByAll ?? 0)} of ${plural(permissions, "permission", "permissions")}`;

const gapsText = (line: DelegationLine): string => line.gaps.map((gap) => gapText(gap, line.distinct ?? 0)).join("; ");

/**
 * Who may act for each deployer: one line per registry entry, how many addresses it delegated to, what every one of them
 * holds, and only the permissions where the rights differ. "Every permission" is written only when every address holds
 * every one. The protocol delegates nothing and has no line.
 */
export function DelegationsPanel({ read }: { read: Hip4DeployersRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.delegations.data ?? null;
  const lines = useMemo(() => (data ? delegationLines(data) : []), [data]);
  const permissions = data?.permissions.length ?? 0;
  const differ = linesThatDiffer(lines).length;
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const everyCell = (line: DelegationLine) => (line.heldByAll === null ? <Dash why={whyNot(line)} /> : <Words>{everyText(line, permissions)}</Words>);
  const gapsCell = (line: DelegationLine) => {
    if (line.heldByAll === null) return <Dash why={whyNot(line)} end={false} />;
    if (line.gaps.length === 0) return <span className="text-text-secondary">None</span>;
    const text = gapsText(line);
    return (
      <span className="line-clamp-2 min-w-0 whitespace-normal text-[13px] leading-4 [[data-capture-frame]_&]:block [[data-capture-frame]_&]:overflow-visible [[data-capture-frame]_&]:whitespace-nowrap [[data-capture-frame]_&]:text-[12px]" title={text}>
        {text}
      </span>
    );
  };

  const columns = useMemo(() => {
    const list: Array<FitColumn<DelegationLine>> = [
      // The last column holds a sentence: it takes most of the room, so an image can write it on one line.
      { id: "name", header: "Deployer", width: "minmax(72px,0.6fr)", need: 72, fold: 0, cell: (line) => <DeployerName deployer={line.deployer} /> },
      { id: "count", header: "Delegated addresses", width: "minmax(128px,0.6fr)", need: 128, fold: 0, numeric: true, cell: countCell },
      // Left out of an image: the list of what they do not all hold needs the width, and its "None" says the rest.
      { id: "every", header: "Held by every address", width: "minmax(144px,1fr)", need: 144, fold: 1, numeric: true, captureHide: true, cell: everyCell },
      { id: "gaps", header: "Not held by every address", width: "minmax(230px,4fr)", need: 230, fold: 0, cell: gapsCell },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
    // The cells read `permissions`, which changes only with the answer.
  }, [phone, boxWidth, permissions]); // eslint-disable-line react-hooks/exhaustive-deps

  const tip = (line: DelegationLine) => (
    <>
      <TipTitle>{deployerLabel(line.deployer)}</TipTitle>
      {line.distinct !== null &&
        line.distinct > 0 &&
        (data?.permissions ?? []).map((permission) => (
          <TipLine key={permission}>
            <TipFigure label={permissionText(permission)} value={`${formatCount(line.holders?.[permission]?.length ?? 0)} of ${formatCount(line.distinct ?? 0)}`} />
          </TipLine>
        ))}
    </>
  );

  return (
    <Panel
      id="hip4-delegations"
      title="Delegations"
      suffix="who may act for each deployer"
      capture={{ filename: "hip4-delegations", claim: data ? `For ${formatCount(differ)} of the ${formatCount(lines.length)} deployers of the registry, the rights are not the same on every address.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Rights that differ" size="sm" value={`${formatCount(differ)} of ${formatCount(lines.length)}`} sub="deployers of the registry" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "A permission is what a deployer lets an address do for it" }, { label: "Protocol has no delegation" }]} />}
      emptyLabel="No deployer in the registry"
      skeletonSize={5}
      reserveHeight={240}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={lines}
          rowId={(line) => line.deployer}
          title="Delegations"
          description="Who may act for each deployer of the registry."
          card={(line) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <span className="text-[14px] leading-5">
                <DeployerName deployer={line.deployer} />
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-x-3">
                <CardValue label="Delegated addresses" value={countCell(line)} />
                <CardValue label="Held by every address" words value={line.heldByAll === null ? <Dash why={whyNot(line)} end={false} /> : everyText(line, permissions)} />
              </div>
              {line.gaps.length > 0 && (
                <div className="mt-1.5">
                  <CardValue label="Not held by every address" words value={gapsText(line)} />
                </div>
              )}
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption="Delegated addresses and their rights, by deployer" columns={columns} rows={lines} rowId={(line) => line.deployer} rowHeight={38} rowTip={tip} captureRows={8} emptyLabel="No deployer in the registry" />
        </div>
      )}
    </Panel>
  );
}
