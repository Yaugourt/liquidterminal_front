"use client";

import { useState } from "react";
import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useValidatorSet } from "@/services/validators";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { countText, pctText, plural } from "../shared/format";
import { panelOf } from "../shared/panel";
import { ValidatorsShell, type PanelRowEntry } from "../shared/ValidatorsShell";
import { SET_FAQ } from "./faq";
import { ClassesPanel, CumulativePanel, GlancePanel, GroupsPanel, NO_FILTER, TABLE_ID, TablePanel, type Filters } from "./panels";
import { SetReport } from "./SetReport";

const WAIT = "Loading";

function Content() {
  const hook = useValidatorSet();
  const read = useReadState(hook);
  const [filters, setFilters] = useState<Filters>(NO_FILTER);
  const d = read.data;
  const concentration = d?.concentration.data ?? null;
  const classes = d?.commissions.data?.classes ?? [];
  const third = concentration?.thresholds.find((row) => row.over === "third");
  const table = d?.table.data ?? null;
  /** A row under the table filters it: the table comes back on screen when it does. */
  const pick = (change: Partial<Filters>) => {
    setFilters({ ...NO_FILTER, ...change });
    if (Object.values(change).some(Boolean)) document.getElementById(TABLE_ID)?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "Validator set", summary: WAIT, node: <GlancePanel {...panelOf(read, d?.glance)} /> }] },
    { variant: "full", panels: [{ block: "concentration", kind: "chart", size: "wide", title: "Cumulative share", summary: third ? `${countText(third.validators)} validators over one third` : WAIT, node: <CumulativePanel {...panelOf(read, d?.concentration)} table={table?.rows ?? null} /> }] },
    { variant: "full", panels: [{ block: "table", kind: "table", size: "wide", title: "All validators", summary: table ? plural(table.rows.length, "validator") : WAIT, node: <TablePanel {...panelOf(read, d?.table)} filters={filters} onFilters={setFilters} groups={concentration?.groups ?? []} classes={classes} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "concentration", key: "groups", kind: "chart", title: "Validators with a common name", summary: concentration?.groups[0] ? `${concentration.groups[0].label}: ${pctText(concentration.groups[0].share)}` : concentration ? "None" : WAIT, node: <GroupsPanel {...panelOf(read, d?.concentration)} picked={filters.group} onPick={(group) => pick({ group })} /> },
        { block: "commissions", kind: "table", size: "medium", title: "Commission and reward rate", summary: d?.glance.data ? `Median ${pctText(d.glance.data.commission.median)}` : WAIT, node: <ClassesPanel {...panelOf(read, d?.commissions)} picked={filters.commission} onPick={(commission) => pick({ commission })} /> },
      ],
    },
  ];
  return <ValidatorsShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.set} subject="The register of validators" rows={rows} faq={SET_FAQ} report={(data) => <SetReport data={data} onRetry={read.refetch} />} />;
}

/** The Validators tab: the whole register, Screen and Report from one read. */
export function SetPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
