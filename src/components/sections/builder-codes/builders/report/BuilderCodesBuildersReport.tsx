"use client";

import type { DataTableColumn } from "@/components/socle/DataTable";
import type { BuilderCodesBuilders, BuilderCodesRankedRow, BuilderCodesSort } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { createSourceList, readNote, ReportTable, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { pctText } from "../../../hip3/shared/labels";
import { builderLabel } from "../../shared/BuilderCell";
import { countText, fullCountText, reasonText, usdText, WINDOW_TEXT } from "../../shared/labels";
import { BuilderCodesSheet, type ReportPage } from "../../shared/ReportPages";
import { builderReach, nameLines, sumShares, type NameLine } from "../model";
import { ReachChart } from "../ReachChart";
import { feesPerUser, LEAST_USERS, perUserRows, rateBins } from "../../shared/ratios";
import { medianOf } from "../../trends/model";
import { bpText, onTenThousand } from "../../trends/rates";

const LISTED = 25;
const TIERS = [1, 3, 10, 25, 100] as const;
const SORT_WORDS: Record<BuilderCodesSort, string> = { builderFees: "builder fees", volume: "volume", users: "users", fills: "fills" };

const HEADLINE: Record<BuilderCodesSort, (row: BuilderCodesRankedRow, window: string) => string> = {
  builderFees: (row, window) => `The largest builder earned ${usdText(row.builderFees)} in fees in ${window}`,
  volume: (row, window) => `The largest builder carried ${usdText(row.volume)} of volume in ${window}`,
  users: (row, window) => `The most used builder had ${fullCountText(row.users)} users in ${window}`,
  fills: (row, window) => `The busiest builder had ${countText(row.fills)} fills in ${window}`,
};

interface TierLine {
  id: string;
  label: string;
  share: number | null;
}

/**
 * The Report of the Builders tab, for the window and sort on screen (no second read). Builder names are the data source's
 * codes, in their own table cells, never in a sentence of ours.
 */
export function BuilderCodesBuildersReport({ data, onRetry }: { data: BuilderCodesBuilders; onRetry: () => void }) {
  const phone = useIsPhone();
  const ranking = data.ranking.data;
  const readAt = data.ranking.readAt;
  if (!ranking || readAt === null || ranking.rows.length === 0) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report yet" />;

  const { rows, sort } = ranking;
  const window = WINDOW_TEXT[ranking.window];
  const words = SORT_WORDS[sort];
  const sources = createSourceList();
  const rankSource = () => sources.cite("rank", `Data source, the ${fullCountText(rows.length)} largest builders by ${words} over ${window}, read through Liquid Terminal${readNote(readAt)}.`);
  const statsSource = () => sources.cite("stats", `Data source, totals of all builders over ${window}, read through Liquid Terminal${readNote(data.asOf.statsAt)}.`);
  const chapters: ReportPage[] = [];

  const allColumns: DataTableColumn<BuilderCodesRankedRow>[] = [
    { id: "n", header: "#", width: "28px", numeric: true, cell: (row) => String(row.rank) },
    { id: "b", header: "Builder", width: "minmax(104px,1fr)", cell: (row) => <span className={row.name.text ? undefined : "mono"}>{builderLabel(row)}</span> },
    { id: "f", header: "Builder fees", width: "minmax(72px,auto)", numeric: true, cell: (row) => usdText(row.builderFees) },
    { id: "v", header: "Volume", width: "minmax(60px,auto)", numeric: true, cell: (row) => usdText(row.volume) },
    // One count column: fills only when they are the ranking.
    sort === "fills"
      ? { id: "x", header: "Fills", width: "minmax(56px,auto)", numeric: true, cell: (row) => countText(row.fills) }
      : { id: "u", header: "Users", width: "minmax(56px,auto)", numeric: true, cell: (row) => fullCountText(row.users) },
  ];
  // A phone has room for one amount: the one that ranks, else the fees. The Screen keeps them all.
  const dropped = sort === "volume" ? "f" : "v";
  const rankColumns = phone ? allColumns.filter((column) => column.id !== dropped) : allColumns;
  const listed = rows.slice(0, LISTED);
  const rankCaption = `The ${fullCountText(listed.length)} largest builders by ${words}, ${window}`;
  chapters.push({
    id: "ranking",
    subject: "Ranking",
    title: HEADLINE[sort](rows[0], window),
    text: `${ranking.activeBuilders === null ? "" : `${fullCountText(ranking.activeBuilders)} builders were active. `}The ranking is the data source's own, sorted by ${words}. Volume counts every fill that carries the builder's code, buys and sells. A user of two builders is in both rows, so users are never added up.`,
    caption: rankCaption,
    note: `A builder with no registered code shows its address. ${ranking.activeBuilders === null ? `Source ${rankSource()}` : `Sources ${rankSource()} and ${statsSource()}`}.`,
    figure: <ReportTable caption={rankCaption} columns={rankColumns} rows={listed} rowId={(row) => row.address} />,
  });

  // Users and fills have no share of the total in the answer: only a ranking by fees or by volume can be added up.
  const key = sort === "builderFees" ? "shareOfFees" : sort === "volume" ? "shareOfVolume" : null;
  if (key) {
    const tiers: TierLine[] = TIERS.filter((top) => top <= rows.length).map((top) => ({ id: String(top), label: top === 1 ? "Largest" : `Top ${top}`, share: sumShares(rows.slice(0, top), key) }));
    const ten = tiers.find((tier) => tier.id === "10")?.share ?? null;
    const tierColumns: DataTableColumn<TierLine>[] = [
      { id: "t", header: "Builders", width: "minmax(0,1fr)", cell: (row) => row.label },
      { id: "s", header: `Share of ${words}`, width: "minmax(128px,auto)", numeric: true, cell: (row) => (row.share === null ? <NoData reason={reasonText(rows.find((line) => line[key].value === null)?.[key].reason)} /> : pctText(row.share)) },
    ];
    const caption = `Part of all ${words} held by the largest builders, ${window}`;
    chapters.push({
      id: "concentration",
      subject: "Concentration",
      title: ten !== null ? `The ten largest builders hold ${pctText(ten)} of ${words}` : `How ${words} are spread`,
      text: "Each line adds up the builders ranked above it, against the total of every active builder.",
      caption,
      note: `Sources ${rankSource()} and ${statsSource()}.`,
      figure: <ReportTable caption={caption} columns={tierColumns} rows={tiers} rowId={(row) => row.id} />,
    });
  }

  const reach = builderReach(rows);
  if (reach) {
    const caption = `Users and volume of the builders listed, ${window}`;
    chapters.push({
      id: "reach",
      subject: "Users and volume",
      title: `The ${fullCountText(reach.small.count)} builders with the fewest users carry ${pctText(reach.small.volume)} of the volume listed`,
      text: `None of them has more than ${fullCountText(reach.small.upTo)} users.${reach.small.fees === null ? "" : ` They earn ${pctText(reach.small.fees)} of the builder fees listed.`} The median builder carries ${usdText(reach.medianPerUser)} for each user, the highest ${usdText(reach.top.perUser)}.`,
      caption,
      note: `One dot per builder, its area the builder fees. Each step of a scale is ten times the last; a slanted line is one volume per user. Source ${rankSource()}.`,
      drawn: true,
      figure: <ReachChart reach={reach} height={phone ? 320 : 380} names={phone ? 3 : 6} />,
    });
  }

  const { bins, median: rate, read: rated } = rateBins(rows);
  const earners = perUserRows(rows);
  if (rate !== null && rated >= 5) {
    const caption = `Builders by the fee they charge, ${window}`;
    const each = medianOf(earners.map((entry) => entry.value));
    const last = bins.length - 1;
    const lines = bins.map((bin, index) => ({ id: String(bin.from), label: index === last ? `More than ${bin.from} bp` : `${bin.from} to ${bin.from + 1} bp`, count: bin.rows.length, perUser: medianOf(bin.rows.filter((row) => row.users >= LEAST_USERS).map(feesPerUser)) })).filter((line) => line.count > 0);
    const chargeColumns: DataTableColumn<(typeof lines)[number]>[] = [
      { id: "r", header: "Builder fee", width: "minmax(0,1fr)", cell: (row) => row.label },
      { id: "c", header: "Builders", width: "minmax(72px,auto)", numeric: true, cell: (row) => fullCountText(row.count) },
      { id: "u", header: "Fees per user", width: "minmax(104px,auto)", numeric: true, cell: (row) => (row.perUser === null ? <NoData reason={`No builder with ${LEAST_USERS} users at this rate`} /> : usdText(row.perUser)) },
    ];
    chapters.push({
      id: "charge",
      subject: "What builders charge",
      title: `The median builder charges ${bpText(rate)}, ${onTenThousand(rate)}`,
      text: `1 basis point is $1 on a $10,000 trade. The rate is what users paid over what they traded, not the rate a builder posts. ${each === null ? "" : `The median builder with ${LEAST_USERS} users or more earned ${usdText(each)} from each.`}`,
      caption,
      note: `Fees per user is the median of the builders of the line with ${LEAST_USERS} users or more. Source ${rankSource()}.`,
      figure: <ReportTable caption={caption} columns={chargeColumns} rows={lines} rowId={(row) => row.id} />,
    });
  }

  const names = data.names.data;
  if (names && names.listed > 0) {
    const nameColumns: DataTableColumn<NameLine>[] = [
      { id: "l", header: "Name from", width: "minmax(0,1fr)", cell: (row) => row.label },
      { id: "c", header: "Builders", width: "minmax(72px,auto)", numeric: true, cell: (row) => fullCountText(row.count) },
      { id: "v", header: "Share of volume", width: "minmax(112px,auto)", numeric: true, cell: (row) => (row.volume === null ? <NoData reason={reasonText("BUILDER_CODES_READS_APART")} /> : pctText(row.volume)) },
    ];
    const caption = "Where the names of the listed builders come from";
    chapters.push({
      id: "names",
      subject: "Names",
      title: `${fullCountText(names.withCode)} of the ${fullCountText(names.listed)} builders listed go by a registered code`,
      text: "A name is shown only with its source. A builder with no code is written with its address.",
      caption,
      note: `Source ${rankSource()}.`,
      figure: <ReportTable caption={caption} columns={nameColumns} rows={nameLines(names, rows)} rowId={(row) => row.id} />,
    });
  }

  return <BuilderCodesSheet kicker="Builder codes · Builders" deck={`The largest Hyperliquid builders by ${words} over ${window}, from the last read of the data source.`} readAt={readAt} chapters={chapters} sources={sources.list()} />;
}
