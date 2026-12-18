"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectsGlance, ProjectsOverview } from "@/services/projects";
import { pctText } from "../../../hip3/shared/labels";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { Gap } from "../../shared/Gap";
import { shareOf, singleProjectCategories } from "../model";
import type { ProjectsRead } from "../read";

const pick = (answer: ProjectsOverview) => answer.glance;
const EXPECTED = ["liquidterminal"] as const;
const isEmpty = (data: ProjectsGlance) => data.listed === 0;

/**
 * The directory at a glance, in one ribbon: the rows listed, the categories, the rows with data attached, the websites
 * and the public goods. Every count is a number of rows of our list, never the size of the ecosystem. Each figure is
 * said here and nowhere else on the page; a figure that does not exist is written with its reason, never left blank.
 */
export function GlancePanel({ read }: { read: ProjectsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const g = read.data?.glance.data ?? null;
  const categories = read.data?.byCategory.data ?? null;
  if (!g) return null;

  const linkedShare = shareOf(g.linkedToIndex, g.listed);
  const sitesShare = shareOf(g.sitesListed, g.listed);
  const claim = `Liquid Terminal lists ${formatCount(g.listed)} projects in ${formatCount(g.categories)} categories; ${formatCount(g.linkedToIndex)} have figures from a third-party index attached.`;

  return (
    <Panel
      id="projects-glance"
      title="Directory at a glance"
      suffix="rows listed"
      flush
      skeleton="kpis"
      skeletonSize={5}
      emptyLabel="No project is listed"
      capture={{ filename: "projects-at-a-glance", claim }}
      legend={<Legend items={[{ label: "A list, not a ranking" }, { label: "Listing is not an endorsement" }, { label: "Counts are rows of the list" }]} />}
      {...state}
    >
      <Ribbon count={5}>
        <RibbonCell
          label="Projects listed"
          value={formatCount(g.listed)}
          lines={[{ label: "Added in 30 days", value: formatCount(g.addedLast30d) }]}
        />
        <RibbonCell
          label="Categories"
          value={formatCount(g.categories)}
          lines={
            categories
              ? [
                  { label: "One project", value: formatCount(singleProjectCategories(categories.rows)) },
                  { label: "No category", value: formatCount(categories.uncategorized) },
                ]
              : []
          }
        />
        <RibbonCell
          label="With data attached"
          value={formatCount(g.linkedToIndex)}
          split={g.listed > 0 ? [{ value: g.linkedToIndex, tone: "hip3" }, { value: Math.max(0, g.listed - g.linkedToIndex), tone: "muted" }] : undefined}
          lines={[
            { label: "Of listed", value: linkedShare === null ? "" : pctText(linkedShare) },
            { label: "Other sections", value: <Gap text="none" title="No link between a project and another section is kept yet: a link is never guessed from a name" /> },
          ]}
        />
        <RibbonCell
          label="Websites listed"
          value={formatCount(g.sitesListed)}
          lines={[
            { label: "Of listed", value: sitesShare === null ? "" : pctText(sitesShare) },
            { label: "Checked", value: g.sitesChecked === null ? <Gap text="not run" title="Liquid Terminal does not check the websites yet: a site is listed, not known to answer" /> : formatCount(g.sitesChecked) },
          ]}
        />
        <RibbonCell
          label="Public goods approved"
          value={g.publicGoodsApproved === null ? <Gap text="not read" title="The count of approved public goods could not be read" /> : formatCount(g.publicGoodsApproved)}
        />
      </Ribbon>
    </Panel>
  );
}
