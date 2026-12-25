"use client";

import { useMemo } from "react";
import { Check } from "lucide-react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import type { Hip4DeployerPage } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { WHOLE_IN_IMAGE } from "../../shared/cells";
import { DeployerAddress } from "../../deployers/cells";
import { permissionText, plural } from "../../deployers/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { permissionShort } from "../labels";
import { addressLines, type AddressLine } from "../model";
import type { Hip4DeployerPageRead } from "../read";

const pick = (page: Hip4DeployerPage) => page.delegations;
const EXPECTED = ["hyperliquid"] as const;

const addressCell = (line: AddressLine) => <DeployerAddress row={{ address: line.address, inRegistry: true }} />;

/** A permission of one address: a tick, or the word "No". It is read, so it is never a dash. */
function Held({ held, permission }: { held: boolean; permission: string }) {
  if (!held) return <span className="font-sans text-text-tertiary" title={`${permissionText(permission)}: not held`}>No</span>;
  return (
    <span className="inline-flex justify-end" title={`${permissionText(permission)}: held`}>
      <Check aria-hidden size={16} />
      <span className="sr-only">Yes</span>
    </span>
  );
}

/** The narrowest box that holds the address and the five permission columns, the table's 12 px gaps included. */
const TABLE_NEED = 150 + 5 * 108 + 5 * 12;

/**
 * Who may act for the deployer: one row per delegated address and one column per permission, or one card per address
 * where the box cannot hold the five columns: a permission is never folded away. An address is an address, not a
 * person; the chain gives it no name.
 */
export function DelegationsPanel({ read }: { read: Hip4DeployerPageRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.delegations.data ?? null;
  const lines = useMemo(() => (data ? addressLines(data) : []), [data]);
  const permissions = useMemo(() => data?.permissions ?? [], [data]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const list: Array<FitColumn<AddressLine>> = [
      { id: "address", header: "Address", width: "minmax(150px,1.4fr)", need: 150, fold: 0, cell: addressCell },
      ...permissions.map((permission, index) => ({
        id: permission,
        header: permissionShort(permission, permissionText(permission)),
        width: "minmax(108px,1fr)",
        need: 108,
        // A permission past the five known ones leaves first on a narrow box; the row's words on a phone keep them all.
        fold: index < 5 ? 0 : index,
        numeric: true,
        cell: (line: AddressLine) => <Held held={line.held.includes(permission)} permission={permission} />,
      })),
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [permissions, phone, boxWidth]);
  const cards = phone || (boxWidth > 0 && boxWidth < TABLE_NEED);

  const all = lines.filter((line) => line.notHeld.length === 0).length;
  const name = read.data ? deployerLabel(read.data.deployer) : "";
  const words = (list: readonly string[]) => list.map(permissionText).join(", ");

  return (
    <Panel
      id="hip4-deployer-delegations"
      title="Delegations"
      suffix={phone ? undefined : "one row per address, one column per permission"}
      capture={{ filename: "hip4-deployer-delegations", claim: data ? `${name} · ${plural(lines.length, "delegated address", "delegated addresses")}, ${all} with every permission.` : undefined }}
      // A card writes each permission in full, so it needs no key to the column headers.
      legend={<Legend items={cards ? [{ label: "An address is not a person" }] : [{ label: "A permission is what a deployer lets an address do for it" }, { label: "Register outcome: an isolated one. Add outcome: to a question" }]} />}
      skeletonSize={3}
      reserveHeight={120}
      {...state}
    >
      {/* Measured around both forms, so the box keeps its width when the table gives way to the cards. */}
      <div ref={boxRef}>
        {cards ? (
          <PhoneCards
            rows={lines}
            rowId={(line) => line.address}
            title="Delegations"
            description={`The addresses delegated by ${name}.`}
            card={(line) => (
              <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
                {addressCell(line)}
                <div className="mt-1.5">
                  <CardValue label="Holds" words value={line.notHeld.length === 0 ? "Every permission" : line.held.length === 0 ? "No permission" : words(line.held)} />
                </div>
                {line.notHeld.length > 0 && (
                  <div className="mt-1.5">
                    <CardValue label="Not held" words value={words(line.notHeld)} />
                  </div>
                )}
              </li>
            )}
          />
        ) : (
          <div className={WHOLE_IN_IMAGE}>
            <DataTable caption="Delegated addresses and their permissions" columns={columns} rows={lines} rowId={(line) => line.address} rowHeight={32} captureRows={8} emptyLabel="No delegated address" />
          </div>
        )}
      </div>
    </Panel>
  );
}
