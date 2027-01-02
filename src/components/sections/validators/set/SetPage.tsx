"use client";

import { useState } from "react";
import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelView } from "@/components/socle/PanelView";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useValidatorSet } from "@/services/validators";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { besidesOwn, ownStakesFill, saidAbove } from "../shared/first-fill";
import { countText, pctText, plural } from "../shared/format";
import { panelOf } from "../shared/panel";
import { ValidatorsShell, type PanelRowEntry } from "../shared/ValidatorsShell";
import { ownSummary } from "./charts-model";
import { SET_FAQ } from "./faq";
import { AwayPanel, ClassesPanel, CumulativePanel, GlancePanel, GroupsPanel, NO_FILTER, OwnStakePanel, TABLE_ID, TablePanel, type Filters } from "./panels";
import { SetReport } from "./SetReport";

const WAIT = "Loading";

function Content() {
  const hook = useValidatorSet();
  const read = useReadState(hook);
  const view = usePanelView();
  const [filters, setFilters] = useState<Filters>(NO_FILTER);
  const d = read.data;
  const concentration = d?.concentration.data ?? null;
  const classes = d?.commissions.data?.classes ?? [];
  const third = concentration?.thresholds.find((row) => row.over === "third");
  const table = d?.table.data ?? null;
  const notRead = table ? ownSummary(table.rows).notRead : 0;
  /** A row under the table filters it: the table comes back on screen when it does. */
  const pick = (change: Partial<Filters>) => {
    setFilters({ ...NO_FILTER, ...change });
    if (Object.values(change).some(Boolean)) document.getElementById(TABLE_ID)?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "Validator set", summary: WAIT, node: <GlancePanel {...panelOf(read, d?.glance)} /> }] },
    { variant: "full", panels: [{ block: "concentration", kind: "chart", size: "wide", title: "Cumulative share", summary: third ? `${countText(third.validators)} validators over one third` : WAIT, node: <CumulativePanel {...panelOf(read, d?.concentration)} table={table?.rows ?? null} /> }] },
    { variant: "full", panels: [{ block: "table", kind: "table", size: "wide", title: "All validators", summary: table ? plural(table.rows.length, "validator") : WAIT, node: <TablePanel {...panelOf(read, saidAbove(d?.table))} filters={filters} onFilters={setFilters} groups={concentration?.groups ?? []} classes={classes} /> }] },
    { variant: "full", panels: [{ block: "concentration", key: "groups", kind: "table", size: "medium", title: "Validators with a common name", summary: concentration?.groups[0] ? `${concentration.groups[0].label}: ${pctText(concentration.groups[0].share)}` : concentration ? "None" : WAIT, node: <GroupsPanel {...panelOf(read, d?.concentration)} picked={filters.group} onPick={(group) => pick({ group })} /> }] },
    { variant: "full", panels: [{ block: "commissions", kind: "mixed", size: view === "charts" ? "wide" : "medium", title: "Commission and reward rate", summary: d?.glance.data ? `Median ${pctText(d.glance.data.commission.median)}` : WAIT, node: <ClassesPanel {...panelOf(read, d?.commissions)} table={table?.rows ?? null} picked={filters.commission} onPick={(commission) => pick({ commission })} /> }] },
    // Both draw a column of the table of every validator: Charts has the drawing, Tables and All have the column.
    ...(view === "charts" ? [{
      variant: "halves" as const,
      panels: [
        // Not one own stake read: the line above says so, and the other drawing takes the width.
        ...(table && notRead === table.rows.length ? [] : [{ block: "table", key: "own", kind: "chart" as const, title: "Who has their own HYPE at stake?", summary: `Against the documented minimum`, node: <OwnStakePanel {...panelOf(read, saidAbove(d?.table))} /> }]),
        { block: "table", key: "away", kind: "chart" as const, title: "Which validators were away?", summary: d?.glance.data ? `${countText(d.glance.data.uptime.month.under100)} under 100% over 30 days` : WAIT, node: <AwayPanel {...panelOf(read, besidesOwn(d?.table))} /> },
      ],
    }] : []),
  ];
  return <ValidatorsShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.set} subject="The register of validators" lead={table && ownStakesFill(table.rows.length - notRead, table.rows.length)} rows={rows} faq={SET_FAQ} report={(data) => <SetReport data={data} onRetry={read.refetch} />} />;
}

/** The Validators tab: the whole register, Screen and Report from one read. */
export function SetPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
