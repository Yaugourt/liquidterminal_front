"use client";

import { useCallback, useEffect, useState } from "react";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import { parsePanelView, SHOW_PARAM, withPanelView, type PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { readAddress } from "@/components/socle/view-address";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ProjectModal } from "@/components/ecosystem/project/ProjectModal";
import { useAuthContext } from "@/contexts/auth.context";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { canCreateProject } from "@/lib/roleHelpers";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useProjectsDirectory, type DirectoryData, type DirectoryQuery, type DirectorySort } from "@/services/projects";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { Views } from "../shared/Views";
import { ContactsPanel, EarnersPanel, HoldersPanel } from "./ChartPanels";
import { FiltersPanel } from "./FiltersPanel";
import { ListPanel } from "./ListPanel";
import { directoryHref } from "./query";

const PROJECTS = HL_SECTIONS.find((section) => section.id === "projects");

/** A search is sent this long after the last key. */
const SEARCH_DELAY_MS = 250;

/**
 * The Directory of the Projects section. The back filters, sorts and pages; the page keeps the query in its address
 * (`/projects/directory?category=DeFi&sort=tvl`) so a filtered list can be shared. A new filter goes back to page 1. The
 * filters stay in the three views: they choose what the charts count as well as what the list shows.
 */
export function DirectoryPage({ initialQuery, initialShow }: { initialQuery: DirectoryQuery; initialShow: PanelView }) {
  const [query, setQuery] = useState<DirectoryQuery>(initialQuery);
  const [search, setSearch] = useState(initialQuery.q);
  const { user } = useAuthContext();
  const hook = useProjectsDirectory(query);
  const read = useReadState(hook);
  const list = read.data?.list.data ?? null;
  useReportReadTime(read.data?.list.readAt ?? null);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery((current) => (current.q === search ? current : { ...current, q: search, page: 1 })), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    // The choice of panels is in the same address: a new filter keeps it.
    const href = withPanelView(directoryHref(query), parsePanelView(readAddress(SHOW_PARAM)));
    if (`${window.location.pathname}${window.location.search}` !== href) window.history.replaceState(window.history.state, "", href);
  }, [query]);

  const update = useCallback((patch: Partial<DirectoryQuery>) => setQuery((current) => ({ ...current, ...patch, page: patch.page ?? 1 })), []);
  const onPage = useCallback(
    (page: number) => {
      update({ page });
      const panel = document.getElementById("projects-directory-list");
      // Below the fixed top bar (52 px) with a margin.
      if (panel) window.scrollTo({ top: panel.getBoundingClientRect().top + window.scrollY - 64 });
    },
    [update]
  );

  const section = PROJECTS ? rebuiltGroup(PROJECTS) : undefined;
  if (!section) return null;
  const failed = read.data === null && read.hasError && !read.isLoading;
  const summary = list ? `${query.category ?? "All categories"}, ${formatCount(list.total)} shown` : "Category and data attached";

  // An answer from before the charts were read has the list alone: one view, no control.
  const drawn = list === null || (list.figures !== undefined && list.contacts !== undefined);
  const rows: BoardRow[] = [
    {
      panels: [
        {
          key: "filters",
          kind: "figures",
          node: (
            <PhoneFold title="Filters" summary={summary}>
              <FiltersPanel read={read} category={query.category} data={query.data} onCategory={(category) => update({ category })} onData={(data: DirectoryData) => update({ data })} />
            </PhoneFold>
          ),
        },
      ],
    },
    ...(drawn
      ? [
          {
            variant: "thirds" as const,
            panels: [
              { key: "holders", kind: "chart" as const, size: "small" as const, node: <PhoneFold title="Which ones hold money?" summary="By TVL on Hyperliquid, third-party index"><HoldersPanel read={read} /></PhoneFold> },
              { key: "earners", kind: "chart" as const, size: "small" as const, node: <PhoneFold title="Which ones earn fees?" summary="Last 24 hours, third-party index"><EarnersPanel read={read} /></PhoneFold> },
              { key: "contacts", kind: "chart" as const, size: "small" as const, node: <PhoneFold title="Can I check who runs them?" summary="Website, X, Discord and Telegram, by category"><ContactsPanel read={read} /></PhoneFold> },
            ],
          },
        ]
      : []),
    { panels: [{ key: "list", kind: "table", node: <ListPanel read={read} search={search} onSearch={setSearch} sort={query.sort} onSort={(sort: DirectorySort) => update({ sort })} onPage={onPage} /> }] },
  ];

  return (
    <Views show={drawn ? initialShow : null}>
      <SectionHeader section={section} title="Projects" photo={PERPETUALS_PHOTO} activeHref="/projects/directory" />
      <PanelStack>
        {failed ? (
          <StatusLine title="The directory could not be read" action={{ label: "Retry", onClick: read.refetch }}>
            It did not come back. It is asked again by itself.
          </StatusLine>
        ) : (
          <>
            {canCreateProject(user) && (
              // The list is built at most every 5 minutes: an added row shows at the next build.
              <div className="flex justify-end">
                <ProjectModal onSuccess={read.refetch} />
              </div>
            )}
            <PanelBoard rows={rows} />
          </>
        )}
      </PanelStack>
    </Views>
  );
}
