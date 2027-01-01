"use client";

import Link from "next/link";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import { RankBar } from "@/components/socle/RankBar";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { ProjectPage, ProjectPeers } from "@/services/projects";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { Gap } from "../shared/Gap";
import { GAP_TITLE, INDEX_LABEL, usdText } from "../shared/labels";
import { cutName } from "../shared/names";
import { ProjectMark } from "../shared/ProjectMark";

export const PEERS_TITLE = "Is it large for its kind?";
const pick = (answer: ProjectPage) => answer.peers;
const NO_FOOT_SOURCE = [] as const;
const isEmpty = (data: ProjectPeers) => data.rows.length === 0;
type Peer = ProjectPeers["rows"][number];

/** A name that leads to its page; the project of this page is written stronger and leads nowhere. */
const name = (row: Peer, max: number) =>
  row.self ? (
    <b title={row.title} className="font-semibold">{cutName(row.title, max)}</b>
  ) : (
    <Link href={`/projects/${row.slug}`} title={row.title} className="focus-ring rounded-[2px] text-text-secondary hover:text-text-primary hover:underline">
      {cutName(row.title, max)}
    </Link>
  );

/** The project among the rows of its category that show a TVL, the largest first. In Tables, with their fees. */
export function PeersPanel({ read }: { read: ReadState<ProjectPage> }) {
  const tables = usePanelView() === "tables";
  const state = useBlockPanel(read, pick, { expected: NO_FOOT_SOURCE, isEmpty });
  const data = read.data?.peers.data ?? null;
  const rows = data?.rows ?? [];
  const self = rows.find((row) => row.self) ?? null;
  const columns: DataTableColumn<Peer>[] = [
    { id: "rank", header: "#", width: "28px", numeric: true, cell: (row) => String(row.rank) },
    { id: "project", header: "Project", width: "minmax(0,1fr)", cell: (row) => <span className="flex min-w-0 items-center gap-2.5"><ProjectMark title={row.title} logo={row.logo} /><span className="truncate">{name(row, 40)}</span></span> },
    { id: "tvl", header: "TVL", width: "minmax(80px,auto)", numeric: true, cell: (row) => usdText(row.hlTvl) },
    { id: "fees", header: "Fees 24h", width: "minmax(96px,auto)", numeric: true, cell: (row) => (row.fees24h === null ? <Gap text="not reported" title={GAP_TITLE.not_reported} /> : usdText(row.fees24h)) },
  ];
  return (
    <Panel
      id="project-peers"
      title={PEERS_TITLE}
      suffix={data?.category && self ? `number ${self.rank} of ${formatCount(data.withFigure)} in ${data.category}` : "among its category"}
      capture={{ filename: "project-among-its-category" }}
      legend={
        <Legend
          items={[
            ...(data && data.withFigure > rows.length ? [{ label: `${rows.length} of ${formatCount(data.withFigure)} shown` }] : []),
            ...(data && data.total > data.withFigure ? [{ label: `${formatCount(data.total - data.withFigure)} other rows of the category show no TVL: no figure, or under $1,000` }] : []),
            { label: `${INDEX_LABEL}, TVL on Hyperliquid` },
          ]}
        />
      }
      door={data?.category ? { label: "Directory", href: `/projects/directory?category=${encodeURIComponent(data.category)}&sort=tvl` } : undefined}
      emptyLabel="No row of its category has a TVL"
      skeletonSize={8}
      reserveHeight={300}
      {...state}
      source={NO_FOOT_SOURCE}
    >
      {tables ? (
        <DataTable caption="The projects of the category with a TVL on Hyperliquid" columns={columns} rows={rows} rowId={(row) => row.slug} rowHeight={32} />
      ) : (
        <RankBar
          caption="The projects of the category by TVL on Hyperliquid"
          head={["Project", "", "TVL"]}
          rowHeight={28}
          rows={rows.map((row) => ({
            id: row.slug,
            label: <span className="flex min-w-0 items-baseline gap-2"><span className="mono w-5 shrink-0 text-right text-[12px] text-text-tertiary">{row.rank}</span>{name(row, 20)}</span>,
            segments: [{ value: row.hlTvl, tone: row.self ? ("hip3" as const) : ("muted" as const) }],
            value: <span className={cn(row.self && "font-semibold")}>{usdText(row.hlTvl)}</span>,
          }))}
        />
      )}
    </Panel>
  );
}
