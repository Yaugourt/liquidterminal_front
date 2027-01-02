"use client";

import Link from "next/link";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelView } from "@/components/socle/PanelView";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { PROJECT_NOT_FOUND_MESSAGE, PROJECTS_REASON, useProjectPage, type ProjectPage } from "@/services/projects";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { PhoneFold, useIsPhone } from "@/components/socle/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { STATE_TEXT } from "../shared/IndexCell";
import { usdText } from "../shared/labels";
import { ReadingLine } from "../shared/ReadingLine";
import { hypeNotRead } from "../shared/reasons";
import { Views } from "../shared/Views";
import { FactsPanel } from "./FactsPanel";
import { growthOf, monthMoves, monthRows } from "./growth";
import { HISTORY_TITLE, HistoryPanel } from "./HistoryPanel";
import { IndexPanel } from "./IndexPanel";
import { MONTHS_TITLE, MonthsPanel } from "./MonthsPanel";
import { NeighboursPanel } from "./NeighboursPanel";
import { PEERS_TITLE, PeersPanel } from "./PeersPanel";

const PROJECTS = HL_SECTIONS.find((section) => section.id === "projects");
const PAIR_FROM = 1180;
/** Three panels a row: the links and the words of the facts keep their line from this width on. */
const THREE_FROM = 1360;

/** An unknown slug: the fetch throws a 404 with its own message (the data hook keeps only the message). */
const isNotFound = (error: Error | null) => error?.message === PROJECT_NOT_FOUND_MESSAGE;

function indexSummary(page: ProjectPage | null): string {
  const index = page?.index.data?.index;
  if (!index) return "Third-party index";
  return index.state === "figures" ? `TVL on Hyperliquid ${usdText(index.hlTvl)}` : STATE_TEXT[index.state].text;
}

/** Without these days there is nothing to read again, and nothing that failed. */
const SILENT: readonly string[] = [PROJECTS_REASON.historyNoSeries, PROJECTS_REASON.historyNoDays];

interface ProjectPanels {
  index: BoardPanel;
  /** The line that says why the two charts of the stored days are not there. */
  unread: BoardPanel | null;
  history: BoardPanel | null;
  months: BoardPanel | null;
  peers: BoardPanel | null;
  facts: BoardPanel;
  neighbours: BoardPanel;
}

/** The panels of a project with stored days or a category to stand in. Each one stands beside the panels of its own height: other ones in Tables than in Both. */
function ProjectBoard({ panels: { index, unread, history, months, peers, facts, neighbours } }: { panels: ProjectPanels }) {
  const phone = useIsPhone();
  const three = useMinWidth(THREE_FROM);
  const tables = usePanelView() === "tables";
  const some = (...list: Array<BoardPanel | null>) => list.filter((panel): panel is BoardPanel => panel !== null);
  const rest = some(months, peers, facts);
  const line: BoardRow[] = unread ? [{ panels: [unread] }] : [];
  const rows: BoardRow[] =
    tables || phone || !history
      ? [{ panels: [index] }, ...line, { variant: "halves", align: "start", panels: some(history, months, peers, facts, neighbours) }]
      : [
          { panels: [index] },
          { variant: "main-side", align: "start", panels: [history, neighbours] },
          { variant: rest.length === 3 && three ? "thirds" : "halves", align: "start", panels: rest },
        ];
  return <PanelBoard rows={rows} />;
}

/**
 * The page of one directory row (`/projects/[slug]`): what the directory records, what a third-party index gives it,
 * and the newest rows of its category. One read, every 5 minutes. On a phone the figures come first, or the facts when it
 * has none, and the rest is folded.
 * A project with figures has three charts (its stored days from a common start, the same days month by month, its
 * category) and the three views; one without has facts alone: a view would be empty, so there is no control.
 */
export function ProjectPageView({ slug, initialShow }: { slug: string; initialShow: PanelView }) {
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
  const peers = (data?.peers.data?.rows.length ?? 0) > 1;
  const stored = data?.history.data ?? null;
  // A curve and a comparison of months each need enough days; the table of the months is true with one.
  // Without HYPE's price there is no curve either: the panel then stands to say so, it does not leave without a word.
  const history = stored !== null && (growthOf(stored) !== null || hypeNotRead(data?.history));
  const compared = stored !== null && monthMoves(stored).length > 0;
  const months = stored !== null && monthRows(stored).length > 0;
  // A project that is not linked, or with no day stored yet, has nothing to say of them. A read that failed has, with its Retry.
  const unread = (data?.history.data === null && data.history.reasons.some((reason) => !SILENT.includes(reason))) ?? false;
  const charts = peers || history || compared;
  const same = data?.neighbours.data?.category ?? "Other rows of its category";
  const panels: ProjectPanels = {
    index: { key: "index", kind: "figures", node: data && data.index.data === null ? indexNode : <IndexPanel read={read} wide /> },
    unread: unread ? { key: "unread", kind: "mixed", size: "wide", node: <ReadingLine name="The value of each day" block={data?.history} onRetry={read.refetch} /> } : null,
    history: history ? { key: "history", kind: "chart", size: "wide", node: <PhoneFold title={HISTORY_TITLE} summary="Its deposits in dollars and counted in HYPE"><HistoryPanel read={read} /></PhoneFold> } : null,
    months: months ? { key: "months", kind: compared ? "mixed" : "table", size: "medium", node: <PhoneFold title={MONTHS_TITLE} summary="What it gained or lost each month, in HYPE"><MonthsPanel read={read} /></PhoneFold> } : null,
    peers: peers ? { key: "peers", kind: "mixed", size: "medium", node: <PhoneFold title={PEERS_TITLE} summary={`Among ${data?.peers.data?.category ?? "its category"}, by TVL`}><PeersPanel read={read} /></PhoneFold> } : null,
    facts: { key: "facts", kind: "table", size: "medium", node: <PhoneFold title="What the directory records" summary="Category, links and import day"><FactsPanel read={read} /></PhoneFold> },
    neighbours: { key: "neighbours", kind: "table", size: "medium", node: <PhoneFold title="Same category" summary={same}><NeighboursPanel read={read} most={phone ? 5 : 10} /></PhoneFold> },
  };

  return (
    // Before the answer the control stands only if the address asked for a view: it never appears to leave a moment later.
    <Views show={charts || (data === null && initialShow !== "both") ? initialShow : null}>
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
        ) : charts || months || unread ? (
          <ProjectBoard panels={panels} />
        ) : phone ? (
          <>
            <PanelRow variant="full">
              <FactsPanel read={read} />
            </PanelRow>
            <PhoneFold title="In a third-party index" summary={indexSummary(data)}>
              {indexNode}
            </PhoneFold>
            <PhoneFold title="Same category" summary={same}>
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
    </Views>
  );
}
