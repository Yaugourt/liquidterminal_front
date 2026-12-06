"use client";

import { PageSection, TypedDataTable, type Column } from "@/components/common";
import { HL_SECTIONS, type NavSection } from "@/lib/sidebar-config";

const COLUMNS: Column<NavSection>[] = [
  { key: "id", header: "Id", accessor: (s) => <span className="mono">{s.id}</span> },
  { key: "name", header: "Name", accessor: "name" },
  { key: "href", header: "Today's address", accessor: (s) => <span className="mono">{s.href}</span> },
  { key: "v2Href", header: "Address after the rebuild", accessor: (s) => <span className="mono">{s.v2Href}</span> },
  { key: "status", header: "Status", accessor: "status" },
  { key: "hidden", header: "Hidden", accessor: (s) => (s.hidden ? "yes" : "no") },
];

/**
 * Block 2 of the demo page: the section registry that feeds the side menu and
 * the section tabs. Read from `HL_SECTIONS` itself, so it cannot drift.
 */
export function MenuBlock() {
  return (
    <PageSection title="Menu" className="space-y-4">
      <TypedDataTable
        title="Section registry"
        subtitle="The menu shows every section that is not hidden, in this order."
        data={HL_SECTIONS}
        columns={COLUMNS}
        getRowKey={(s) => s.id}
      />
    </PageSection>
  );
}
