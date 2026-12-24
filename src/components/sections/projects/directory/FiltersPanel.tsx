"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { DirectoryData, DirectoryList, ProjectsDirectory } from "@/services/projects";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";

const pick = (answer: ProjectsDirectory) => answer.list;
const EXPECTED = ["liquidterminal"] as const;

/** Categories shown before "Show all": the largest ones. */
const FIRST_CATEGORIES = 12;

/** A filter chip: one choice of a group, pressed when chosen, off when no row would remain. */
function Chip({ label, count, pressed, onClick, disabledReason }: { label: string; count: number; pressed: boolean; onClick: () => void; disabledReason?: string }) {
  const off = !pressed && count === 0;
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={off}
      title={off ? disabledReason : undefined}
      onClick={onClick}
      className={cn(
        "focus-ring inline-flex h-7 items-center gap-1.5 rounded-control border px-2.5 text-[12px] leading-4",
        pressed ? "border-text-primary bg-surface-3 text-text-primary" : "border-border-subtle bg-surface-2 text-text-secondary hover:border-border-strong hover:text-text-primary",
        off && "cursor-not-allowed opacity-50 hover:border-border-subtle hover:text-text-secondary"
      )}
    >
      <span>{label}</span>
      <span className="mono text-text-tertiary">{formatCount(count)}</span>
    </button>
  );
}

/**
 * The filters of the Directory: one category at a time, and what is attached to a row. Every count comes from the back,
 * computed on the rows with the other filters applied; a choice that would leave no row is off with its reason. The
 * links to other sections do not exist yet: one sentence says so instead of six dead chips.
 */
export function FiltersPanel({
  read,
  category,
  data,
  onCategory,
  onData,
}: {
  read: ReadState<ProjectsDirectory>;
  category: string | null;
  data: DirectoryData;
  onCategory: (label: string | null) => void;
  onData: (data: DirectoryData) => void;
}) {
  const phone = useIsPhone();
  const [allCategories, setAllCategories] = useState(false);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (list: DirectoryList) => list.listed === 0 });
  const list = read.data?.list.data ?? null;
  const categories = list?.categories ?? [];
  // The chosen category stays visible even when it is past the first ones.
  const shown = allCategories ? categories : categories.filter((row, k) => k < FIRST_CATEGORIES || row.label === category);
  const inScope = list ? list.attached.index + list.attached.none : 0;
  const dataOptions: ReadonlyArray<{ value: DirectoryData; label: string }> = [
    { value: "all", label: `All ${formatCount(inScope)}` },
    { value: "index", label: `${phone ? "Index" : "Third-party index"} ${formatCount(list?.attached.index ?? 0)}` },
    { value: "none", label: `${phone ? "None" : "Nothing attached"} ${formatCount(list?.attached.none ?? 0)}` },
  ];

  return (
    <Panel id="projects-directory-filters" title="Filters" suffix="one category at a time" capture={false} emptyLabel="No project is listed" skeletonSize={4} reserveHeight={180} {...state}>
      {list && (
        <div className="space-y-4">
          <div>
            <h3 className="mb-2 text-[12px] leading-4 text-text-secondary">Category</h3>
            <div role="group" aria-label="Category" className="flex flex-wrap gap-1.5">
              <Chip label="All categories" count={inScope} pressed={category === null} onClick={() => onCategory(null)} />
              {shown.map((row) => (
                <Chip key={row.label} label={row.label} count={row.count} pressed={row.label === category} onClick={() => onCategory(row.label === category ? null : row.label)} disabledReason="No row with the other filters" />
              ))}
              {categories.length > FIRST_CATEGORIES && (
                <button type="button" onClick={() => setAllCategories((value) => !value)} className="focus-ring h-7 rounded-control px-2 text-[12px] text-text-secondary underline decoration-border-strong underline-offset-2 hover:text-text-primary">
                  {allCategories ? "Show fewer" : `Show all ${formatCount(categories.length)}`}
                </button>
              )}
            </div>
            {list.category?.unknown && <p className="mt-2 text-[12px] text-text-secondary">{`No category is named "${list.category.label}". Choose one above.`}</p>}
          </div>
          <div>
            <h3 className="mb-2 text-[12px] leading-4 text-text-secondary">Data attached</h3>
            <PanelSegment label="Data attached" options={dataOptions} value={data} onChange={onData} />
            <p className="mt-2 text-[12px] leading-4 text-text-secondary">
              Not available yet: builder codes, HIP-3, vaults, validators, spot and DAT entities. No link between a project and another section is stored, and none is guessed from a name.
            </p>
          </div>
          <details className="group text-[12px] leading-5 text-text-secondary">
            <summary className="focus-ring w-fit cursor-pointer rounded-[2px] hover:text-text-primary">About this list</summary>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
              <li>A list, not a ranking. Listing is not an endorsement.</li>
              <li>Counts are rows of the list, not the size of the ecosystem.</li>
              <li>A project with two categories counts in both. No category has a written definition.</li>
              <li>The day of a row is the day it was imported into the list, not a launch date.</li>
            </ul>
          </details>
        </div>
      )}
    </Panel>
  );
}
