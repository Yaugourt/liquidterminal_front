"use client";

import { PageSection } from "@/components/common";
import { HL_SECTIONS, type NavSection } from "@/lib/sidebar-config";
import { DataTable, type DataTableColumn } from "../DataTable";
import { Panel } from "../Panel";
import { DEMO_READ_AT } from "./panel-demo-data";

const mono = (value: string) => <span className="mono">{value}</span>;

const COLUMNS: DataTableColumn<NavSection>[] = [
  { id: "id", header: "Id", width: "minmax(96px,0.6fr)", cell: (s) => mono(s.id) },
  { id: "name", header: "Name", width: "minmax(120px,0.8fr)", cell: (s) => s.name },
  { id: "href", header: "Today's address", width: "minmax(140px,1fr)", cell: (s) => mono(s.href) },
  { id: "v2Href", header: "Address after the rebuild", width: "minmax(160px,1fr)", cell: (s) => mono(s.v2Href) },
  { id: "status", header: "Status", width: "88px", cell: (s) => s.status },
  { id: "hidden", header: "Hidden", width: "64px", cell: (s) => (s.hidden ? "yes" : "no") },
];

/**
 * Block 2 of the demo page: the section registry that feeds the side menu and
 * the section tabs. Read from `HL_SECTIONS` itself, so it cannot drift. The
 * menu shows every section that is not hidden, in this order.
 */
export function MenuBlock() {
  return (
    <PageSection title="Menu" className="space-y-4">
      <Panel id="demo-menu-registry" title="Section registry" suffix="menu order" source="liquidterminal" readAt={DEMO_READ_AT} status="ready">
        <DataTable caption="Section registry" rowHeight={28} rows={HL_SECTIONS} rowId={(s) => s.id} columns={COLUMNS} />
      </Panel>
    </PageSection>
  );
}
