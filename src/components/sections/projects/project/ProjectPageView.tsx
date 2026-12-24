"use client";

import Link from "next/link";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { PROJECT_NOT_FOUND_MESSAGE, useProjectPage, type ProjectPage } from "@/services/projects";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { STATE_TEXT } from "../shared/IndexCell";
import { usdText } from "../shared/labels";
import { FactsPanel } from "./FactsPanel";
import { IndexPanel } from "./IndexPanel";
import { NeighboursPanel } from "./NeighboursPanel";

const PROJECTS = HL_SECTIONS.find((section) => section.id === "projects");
const PAIR_FROM = 1180;

/** An unknown slug: the fetch throws a 404 with its own message (the data hook keeps only the message). */
const isNotFound = (error: Error | null) => error?.message === PROJECT_NOT_FOUND_MESSAGE;

function indexSummary(page: ProjectPage | null): string {
  const index = page?.index.data?.index;
  if (!index) return "Third-party index";
  return index.state === "figures" ? `TVL on Hyperliquid ${usdText(index.hlTvl)}` : STATE_TEXT[index.state].text;
}

/**
 * The page of one directory row (`/projects/[slug]`): what the directory records, what a third-party index gives it,
 * and the newest rows of its category. One read, every 5 minutes. On a phone the facts come first, the rest folded.
 */
export function ProjectPageView({ slug }: { slug: string }) {
  const phone = useIsPhone();
  const paired = useMinWidth(PAIR_FROM);
  const hook = useProjectPage(slug);
  const read = useReadState(hook);
  const data = read.data;
  useReportReadTime(data?.facts.readAt ?? null);
  const section = PROJECTS ? rebuiltGroup(PROJECTS) : undefined;
  if (!section) return null;

  const row = data?.facts.data?.row ?? null;
  const missing = data === null && isNotFound(hook.error);
  const failed = data === null && read.hasError && !read.isLoading && !missing;
  const indexNode = data && data.index.data === null ? <BlockLine name="The third-party index" block={data.index} onRetry={read.refetch} /> : <IndexPanel read={read} />;
  const neighbours = <NeighboursPanel read={read} />;

  return (
    <>
      <SectionHeader section={section} title={row?.title ?? "Projects"} photo={PERPETUALS_PHOTO} activeHref="/projects/directory" />
      <PanelStack>
        <nav aria-label="Breadcrumb" className="text-[12px] leading-4 text-text-secondary">
          <Link href="/projects/directory" className="focus-ring rounded-[2px] hover:text-text-primary hover:underline">
            Directory
          </Link>
          <span aria-hidden> / </span>
          <span className="text-text-primary">{row?.title ?? slug}</span>
        </nav>
        {missing ? (
          <StatusLine title="No project has this address">
            The directory has no row at this address. It may have been renamed: search it in the{" "}
            <Link href="/projects/directory" className="underline underline-offset-2">
              Directory
            </Link>
            .
          </StatusLine>
        ) : failed ? (
          <StatusLine title="The project could not be read" action={{ label: "Retry", onClick: read.refetch }}>
            It did not come back. It is asked again by itself.
          </StatusLine>
        ) : phone ? (
          <>
            <PanelRow variant="full">
              <FactsPanel read={read} />
            </PanelRow>
            <PhoneFold title="In a third-party index" summary={indexSummary(data)}>
              {indexNode}
            </PhoneFold>
            <PhoneFold title="Same category" summary={data?.neighbours.data?.category ?? "Other rows of its category"}>
              {neighbours}
            </PhoneFold>
          </>
        ) : (
          <>
            <PanelRow variant={paired ? "halves" : "full"} className="items-start">
              <FactsPanel read={read} />
              <div className="flex min-w-0 flex-col gap-[var(--page-gut)]">
                {indexNode}
                {neighbours}
              </div>
            </PanelRow>
          </>
        )}
      </PanelStack>
    </>
  );
}
