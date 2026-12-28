"use client";

import { useCallback, useEffect, useState } from "react";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ProjectModal } from "@/components/ecosystem/project/ProjectModal";
import { useAuthContext } from "@/contexts/auth.context";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { canCreateProject } from "@/lib/roleHelpers";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useProjectsDirectory, type DirectoryData, type DirectoryQuery, type DirectorySort } from "@/services/projects";
import { PhoneFold } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { FiltersPanel } from "./FiltersPanel";
import { ListPanel } from "./ListPanel";
import { directoryHref } from "./query";

const PROJECTS = HL_SECTIONS.find((section) => section.id === "projects");

/** A search is sent this long after the last key. */
const SEARCH_DELAY_MS = 250;

/**
 * The Directory of the Projects section. The back filters, sorts and pages; the page keeps the query in its address
 * (`/projects/directory?category=DeFi&sort=tvl`) so a filtered list can be shared. A new filter goes back to page 1.
 */
export function DirectoryPage({ initialQuery }: { initialQuery: DirectoryQuery }) {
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
    const href = directoryHref(query);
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

  return (
    <>
      <SectionHeader section={section} title="Projects" photo={PERPETUALS_PHOTO} activeHref="/projects/directory" />
      <PanelStack>
        {failed ? (
          <StatusLine title="The directory could not be read" action={{ label: "Retry", onClick: read.refetch }}>
            It did not come back. It is asked again by itself.
          </StatusLine>
        ) : (
          <>
            <PhoneFold title="Filters" summary={summary}>
              <PanelRow variant="full">
                <FiltersPanel read={read} category={query.category} data={query.data} onCategory={(category) => update({ category })} onData={(data: DirectoryData) => update({ data })} />
              </PanelRow>
            </PhoneFold>
            {canCreateProject(user) && (
              // The list is built at most every 5 minutes: an added row shows at the next build.
              <div className="flex justify-end">
                <ProjectModal onSuccess={read.refetch} />
              </div>
            )}
            <PanelRow variant="full">
              <ListPanel read={read} search={search} onSearch={setSearch} sort={query.sort} onSort={(sort: DirectorySort) => update({ sort })} onPage={onPage} />
            </PanelRow>
          </>
        )}
      </PanelStack>
    </>
  );
}
