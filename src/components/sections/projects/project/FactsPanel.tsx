"use client";

import type { ReactNode } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectFacts, ProjectPage } from "@/services/projects";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { Gap } from "../shared/Gap";
import { STATE_TEXT } from "../shared/IndexCell";
import { dayText } from "../shared/labels";
import { linkList } from "../shared/ProjectLinks";

const pick = (answer: ProjectPage) => answer.facts;
const EXPECTED = ["liquidterminal"] as const;

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(112px,160px)_minmax(0,1fr)] items-baseline gap-x-4 border-t border-border-subtle py-2 text-[13px] leading-5 first:border-t-0 max-[760px]:grid-cols-1">
      <dt className="text-text-secondary">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/**
 * What the directory records for one row, one fact a line; an absent fact is written with its reason. The description
 * is not shown (its author is not recorded) and no link to another section is stored: each said in one line here.
 */
export function FactsPanel({ read }: { read: ReadState<ProjectPage> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: () => false });
  const facts: ProjectFacts | null = read.data?.facts.data ?? null;
  const row = facts?.row ?? null;
  const links = row ? linkList(row) : [];
  const linkOf = (label: string) => links.find((link) => (label === "Website" ? link.href === row?.website?.url : link.label === label)) ?? null;

  return (
    <Panel
      id="project-facts"
      title="What the directory records"
      suffix="the row of this project"
      capture={false}
      legend={<Legend items={[{ label: "Listing is not an endorsement" }, { label: "Links are not checked" }]} />}
      door={{ label: "Directory", href: row?.categories[0] ? `/projects/directory?category=${encodeURIComponent(row.categories[0])}` : "/projects/directory" }}
      skeletonSize={8}
      reserveHeight={320}
      {...state}
    >
      {row && (
        <dl>
          <Fact label="Category">{row.categories.length > 0 ? row.categories.join(", ") : <Gap text="none" title="No category is set on this row" />}</Fact>
          <Fact label="Import day">
            <span className="mono">{dayText(row.addedDay)}</span>
            <span className="ml-2 text-[12px] text-text-secondary">{row.addedSameDay > 1 ? `one of ${formatCount(row.addedSameDay)} rows imported that day` : "the only row imported that day"}</span>
          </Fact>
          {(["Website", "X", "Discord", "Telegram"] as const).map((label) => {
            const link = linkOf(label);
            return (
              <Fact key={label} label={label}>
                {link ? (
                  <span className="inline-flex flex-wrap items-baseline gap-x-2">
                    <a href={link.href} target="_blank" rel="noopener noreferrer nofollow" className="focus-ring break-all rounded-[2px] underline decoration-border-strong underline-offset-2 hover:decoration-text-secondary">
                      {label === "Website" ? link.label : link.href.replace(/^https?:\/\//, "")}
                    </a>
                    {link.note && <span className="text-[12px] text-text-tertiary">{link.note}</span>}
                  </span>
                ) : (
                  <Gap text="none listed" />
                )}
              </Fact>
            );
          })}
          <Fact label="Ticker as listed">{row.ticker ? <span className="mono">{row.ticker}</span> : <Gap text="none listed" />}</Fact>
          <Fact label="Third-party index">{row.index.state === "not_linked" ? <Gap text={STATE_TEXT.not_linked.text} title={STATE_TEXT.not_linked.title} /> : "linked by a key typed on the row"}</Fact>
          <Fact label="Description">
            <Gap text="not shown" title="The author of a description is not recorded: it is not shown" />
          </Fact>
          <Fact label="Other sections">
            <Gap text="no link stored" title="No link between this project and a builder code, a market, a vault, a validator, a token or a DAT entity is stored; none is guessed from a name" />
          </Fact>
        </dl>
      )}
    </Panel>
  );
}
