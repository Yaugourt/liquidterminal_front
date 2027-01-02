"use client";

import type { ReactNode } from "react";
import { PageSection } from "@/components/common";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import type { BuilderCodesOverview, BuilderCodesWindowRow, BuilderRow, Reasoned } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { createSourceList, readNote, ReportFigure, ReportTable, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { changeText, pctText } from "../../../hip3/shared/labels";
import { builderLabel } from "../../shared/BuilderCell";
import { fullCountText, reasonText, usdText, WINDOW_TEXT } from "../../shared/labels";
import { oldestReadAt } from "../model";
import { rowsOf, share, type TierRow } from "../panels/ConcentrationPanel";

const reasoned = (figure: Reasoned, text: (value: number) => string) => (figure.value === null ? <NoData reason={reasonText(figure.reason)} /> : text(figure.value));

interface Chapter {
  id: string;
  subject: string;
  title: string;
  text: string;
  label: string;
  caption: string;
  note: string;
  figure: ReactNode;
}

/**
 * The Report of the Builder codes Overview: the same answer on paper (no second read). One chapter per block that was
 * read; a block that was not read leaves its chapter unwritten. Builder names are the data source's codes, in their own
 * table cells, never in a sentence of ours.
 */
export function BuilderCodesReport({ data, onRetry }: { data: BuilderCodesOverview; onRetry: () => void }) {
  const phone = useIsPhone();
  const readAt = oldestReadAt(data);
  if (readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report yet" />;

  const sources = createSourceList();
  const statsSource = () => sources.cite("stats", `Data source, builder totals of the last hour, 24 hours, 7 days and 30 days, read through Liquid Terminal${readNote(data.asOf.statsAt)}.`);
  const rankSource = () => sources.cite("rank", `Data source, builder rankings sorted by builder fees, volume and users, read through Liquid Terminal${readNote(data.asOf.rankingsAt)}.`);
  const chapters: Chapter[] = [];
  let tables = 0;
  const label = () => `Table ${++tables}`;

  const a = data.activity.data;
  const w = data.windows.data;
  if (a) {
    const rows: Array<{ id: string; window: string; fees: ReactNode; change: ReactNode; volume: string; users: string }> = [
      { id: "24h", window: WINDOW_TEXT["24h"], fees: usdText(a.builderFees), change: reasoned(a.builderFeesChange, changeText), volume: usdText(a.volume), users: fullCountText(a.uniqueUsers) },
      ...(w?.rows ?? []).map((row: BuilderCodesWindowRow) => ({ id: row.window, window: WINDOW_TEXT[row.window], fees: usdText(row.builderFees), change: reasoned(row.builderFeesChange, changeText), volume: usdText(row.volume), users: fullCountText(row.uniqueUsers) })),
    ];
    const columns: DataTableColumn<(typeof rows)[number]>[] = [
      { id: "w", header: "Window", width: "minmax(0,1fr)", cell: (row) => row.window },
      { id: "f", header: "Builder fees", width: "minmax(72px,auto)", numeric: true, cell: (row) => row.fees },
      { id: "c", header: "Change", width: "minmax(64px,auto)", numeric: true, cell: (row) => row.change },
      { id: "v", header: "Volume", width: "minmax(64px,auto)", numeric: true, cell: (row) => row.volume },
      { id: "u", header: "Users", width: "minmax(72px,auto)", numeric: true, cell: (row) => row.users },
    ];
    chapters.push({
      id: "activity",
      subject: "Activity",
      title: `Builders earned ${usdText(a.builderFees)} in fees in 24 hours`,
      text: `On ${usdText(a.volume)} of volume, buys and sells, over ${fullCountText(a.fills)} fills. The share of Hyperliquid's volume is not given: which side and which markets Hyperliquid's own volume counts is not confirmed yet.`,
      label: label(),
      caption: "Builder activity by rolling window",
      note: `Volume counts buys and sells. The 7 day change is withheld: the previous week is not verified. Source ${statsSource()}.`,
      figure: <ReportTable caption="Builder activity by rolling window" columns={phone ? columns.filter((column) => column.id !== "u") : columns} rows={rows} rowId={(row) => row.id} />,
    });
  }

  const top = data.topBuilders.data?.builderFees;
  if (top) {
    const columns: DataTableColumn<BuilderRow>[] = [
      { id: "n", header: "#", width: "28px", numeric: true, cell: (row) => String(top.rows.indexOf(row) + 1) },
      { id: "b", header: "Builder", width: "minmax(104px,1fr)", cell: (row) => <span className={row.name.text ? undefined : "mono"}>{builderLabel(row)}</span> },
      { id: "f", header: "Builder fees", width: "minmax(72px,auto)", numeric: true, cell: (row) => usdText(row.builderFees) },
      { id: "v", header: "Volume", width: "minmax(64px,auto)", numeric: true, cell: (row) => usdText(row.volume) },
    ];
    chapters.push({
      id: "top",
      subject: "Top builders",
      title: top.share.value !== null ? `Ten builders took ${pctText(top.share.value)} of builder fees in 24 hours` : "The ten builders with the most fees in 24 hours",
      text: top.sum.value !== null ? `Together they earned ${usdText(top.sum.value)}. The ranking is the data source's own, sorted by builder fees.` : "The ranking is the data source's own, sorted by builder fees.",
      label: label(),
      caption: "The ten builders with the most builder fees, 24h",
      note: `Volume counts buys and sells. A builder with no registered code shows its address. Sources ${rankSource()} and ${statsSource()}.`,
      figure: <ReportTable caption="The ten builders with the most builder fees, 24h" columns={columns} rows={top.rows} rowId={(row) => row.address} />,
    });
  }

  const held = data.concentration.data;
  const tiers = held ? rowsOf(held) : [];
  if (held && tiers.length > 0) {
    const ten = held.builderFees?.tiers.find((tier) => tier.top === 10)?.share.value ?? null;
    const columns: DataTableColumn<TierRow>[] = [
      { id: "t", header: "Builders", width: "minmax(0,1fr)", cell: (row) => row.label },
      { id: "v", header: "Volume", width: "minmax(80px,auto)", numeric: true, cell: (row) => share(row.volume) },
      { id: "f", header: "Builder fees", width: "minmax(96px,auto)", numeric: true, cell: (row) => share(row.builderFees) },
    ];
    chapters.push({
      id: "concentration",
      subject: "Concentration",
      title: ten !== null ? `Ten builders took ${pctText(ten)} of builder fees in 30 days` : "How builder fees and volume are spread over 30 days",
      text: "Each column has its own ranking: the builders with the most volume are not always the ones with the most fees.",
      label: label(),
      caption: "Share held by the largest builders, 30 days",
      note: `A share is given only when the ranking and the total were read in the same minute. Sources ${rankSource()} and ${statsSource()}.`,
      figure: <ReportTable caption="Share held by the largest builders, 30 days" columns={columns} rows={tiers} rowId={(row) => row.id} />,
    });
  }

  const split = data.feeSplit.data;
  if (split) {
    const day = split.rows.find((row) => row.window === "24h");
    const columns: DataTableColumn<(typeof split.rows)[number]>[] = [
      { id: "w", header: "Window", width: "minmax(0,1fr)", cell: (row) => WINDOW_TEXT[row.window] },
      { id: "t", header: "Total fees", width: "minmax(88px,auto)", numeric: true, cell: (row) => usdText(row.totalFees) },
      { id: "p", header: "Protocol fees", width: "minmax(96px,auto)", numeric: true, cell: (row) => usdText(row.protocolFees) },
      { id: "s", header: "Builder share", width: "minmax(88px,auto)", numeric: true, cell: (row) => reasoned(row.builderShare, pctText) },
    ];
    chapters.push({
      id: "split",
      subject: "Fee split",
      title: day?.builderShare.value != null ? `Builder fees were ${pctText(day.builderShare.value)} of the fees paid on builder fills` : "The fees paid on builder fills",
      text: "Total fees include the builder fee; protocol fees are the rest: Hyperliquid's part and, on HIP-3 and some spot markets, that of the market's deployer.",
      label: label(),
      caption: "Fees paid on builder fills",
      note: `Source ${statsSource()}.`,
      figure: <ReportTable caption="Fees paid on builder fills" columns={phone ? columns.filter((column) => column.id !== "p") : columns} rows={split.rows} rowId={(row) => row.window} />,
    });
  }

  if (chapters.length === 0) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report yet" />;

  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker="Builder codes · Overview" title={chapters[0].title} deck="Builder fees, volume and the largest builders on Hyperliquid, from the last read of the data source." readAt={new Date(readAt)} findings={chapters.map((chapter) => ({ id: `report-${chapter.id}`, text: chapter.title }))} sources={sources.list()}>
        {chapters.map((chapter, index) => (
          <div key={chapter.id}>
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={<ReportFigure label={chapter.label} caption={chapter.caption} note={chapter.note}>{chapter.figure}</ReportFigure>}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
      </ReportSheet>
    </PageSection>
  );
}
