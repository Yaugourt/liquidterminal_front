"use client";

import type { ReactNode } from "react";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { BuilderCodesBuilder, BuilderCodesHistoryMonth, BuilderCodesMarketRow, BuilderCodesUserRow, Reasoned } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { createSourceList, readNote, ReportTable, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { changeText, pctText } from "../../../hip3/shared/labels";
import { countText, fullCountText, reasonText, usdText, WINDOW_TEXT } from "../../shared/labels";
import { historyWeeks, type HistoryWeek } from "../history";
import { historyClaim, spanText } from "../HistoryPanel";
import { BuilderCodesSheet, type ReportPage } from "../../shared/ReportPages";
import { bestMonth, daysView } from "../days";
import { monthText } from "../DayPanels";

const reasoned = (figure: Reasoned, text: (value: number) => string) => (figure.value === null ? <NoData reason={reasonText(figure.reason)} /> : text(figure.value));

interface ProfileLine {
  id: string;
  label: string;
  value: string;
  change: ReactNode;
}

/**
 * The Report of one builder, for the window on screen (no second read). One chapter per block that was read. The builder
 * is "this builder" in our sentences: its name stays in the page's own line above.
 */
export function BuilderCodesBuilderReport({ data, onRetry }: { data: BuilderCodesBuilder; onRetry: () => void }) {
  const phone = useIsPhone();
  const p = data.profile.data;
  const readAt = data.profile.readAt;
  if (!p || readAt === null || p.fills === 0) return <ReportWaiting failed={false} onRetry={onRetry} loadingText={p?.fills === 0 ? "No fill went through this address in this window" : "Nothing to report yet"} />;

  const window = WINDOW_TEXT[p.window];
  const sources = createSourceList();
  const builderSource = () => sources.cite("builder", `Data source, totals and markets of this builder over ${window}, read through Liquid Terminal${readNote(data.asOf.builderAt)}.`);
  const statsSource = () => sources.cite("stats", `Data source, totals of all builders over ${window}, read through Liquid Terminal${readNote(data.asOf.statsAt)}.`);
  const usersSource = () => sources.cite("users", `Data source, largest users of this builder over ${window}, read through Liquid Terminal${readNote(data.asOf.usersAt)}.`);
  const chapters: ReportPage[] = [];

  const lines: ProfileLine[] = [
    { id: "fees", label: "Builder fees", value: usdText(p.builderFees), change: reasoned(p.builderFeesChange, changeText) },
    { id: "volume", label: "Volume", value: usdText(p.volume), change: reasoned(p.volumeChange, changeText) },
    { id: "users", label: "Users", value: fullCountText(p.users), change: reasoned(p.usersChange, changeText) },
    { id: "fills", label: "Fills", value: countText(p.fills), change: null },
    { id: "markets", label: "Markets", value: fullCountText(p.markets), change: null },
    { id: "total", label: "Total fees", value: usdText(p.totalFees), change: null },
  ];
  const profileColumns: DataTableColumn<ProfileLine>[] = [
    { id: "l", header: "Figure", width: "minmax(0,1fr)", cell: (row) => row.label },
    { id: "v", header: "Value", width: "minmax(88px,auto)", numeric: true, cell: (row) => row.value },
    { id: "c", header: "Change", width: "minmax(72px,auto)", numeric: true, cell: (row) => row.change },
  ];
  const share = p.shareOfFees.value;
  const profileCaption = `This builder over ${window}`;
  chapters.push({
    id: "profile",
    subject: "Activity",
    title: `This builder earned ${usdText(p.builderFees)} in fees in ${window}`,
    text: `${share === null ? "" : `That is ${pctText(share)} of the fees of all builders. `}Volume counts buys and sells. Total fees hold the builder fee and the protocol fee on its fills.`,
    caption: profileCaption,
    note: `${p.window === "7d" ? "No change over 7 days: the previous week is not verified. " : "Change against the period before. "}${share === null ? `Source ${builderSource()}` : `Sources ${builderSource()} and ${statsSource()}`}.`,
    figure: <ReportTable caption={profileCaption} columns={profileColumns} rows={lines} rowId={(row) => row.id} />,
  });

  const history = data.history.data;
  if (history) {
    const columns: DataTableColumn<HistoryWeek>[] = [
      { id: "w", header: "Seven days", width: "minmax(112px,1fr)", cell: (row) => spanText(row.from, row.to) },
      { id: "f", header: "Builder fees", width: "minmax(72px,auto)", numeric: true, cell: (row) => (row.fees === null ? <NoData reason="A day of these seven was not read" /> : usdText(row.fees)) },
      { id: "m", header: "Median day", width: "minmax(72px,auto)", numeric: true, cell: (row) => (row.medianFees === null ? <NoData reason="No day read" /> : usdText(row.medianFees)) },
      { id: "u", header: "Users, median day", width: "minmax(72px,auto)", numeric: true, cell: (row) => (row.medianUsers === null ? <NoData reason="No day read" /> : fullCountText(Math.round(row.medianUsers))) },
    ];
    const caption = "Its last weeks, seven days at a time";
    chapters.push({
      id: "history",
      subject: "Growing, or one good week",
      title: historyClaim(history).replace(/\.$/, ""),
      text: `${history.allFeesMedian.change === null ? "" : `Over the same days the median day of all the builders followed moved ${changeText(history.allFeesMedian.change)}. `}A day counts once Hyperliquid has published its file, one to three days after it: the last one read is ${spanText(history.lastDay, history.lastDay)}. Users are those of each day and are never added up over days.`,
      caption,
      note: `Source ${sources.cite("history", `Hyperliquid, daily files of the fills of this builder, kept by Liquid Terminal${readNote(data.history.readAt)}.`)}.`,
      figure: <ReportTable caption={caption} columns={columns} rows={historyWeeks(history)} rowId={(row) => row.from} />,
    });
  }

  const months = history?.months ?? [];
  const best = bestMonth(months);
  if (history && best && months.length > 1) {
    const { found, newShare } = daysView(history);
    const newest = [...months].reverse().slice(0, 12);
    const columns: DataTableColumn<BuilderCodesHistoryMonth>[] = [
      { id: "m", header: "Month, UTC", width: "minmax(112px,1fr)", cell: (row) => monthText(row.month, true) },
      { id: "f", header: "Builder fees", width: "minmax(80px,auto)", numeric: true, cell: (row) => (row.fees === null ? <NoData reason="No day of this month was read" /> : usdText(row.fees)) },
      { id: "d", header: "Days read", width: "minmax(80px,auto)", numeric: true, cell: (row) => `${row.daysRead} of ${row.days}` },
    ];
    const caption = months.length > newest.length ? `Its last ${newest.length} months` : "Its months, the newest first";
    chapters.push({
      id: "months",
      subject: "Months and new users",
      title: `Its best month was ${monthText(best.month, true)}, with ${usdText(best.fees as number)} in fees`,
      text: `Only months read whole are compared.${found === null || newShare === null ? "" : ` Over the last weeks ${fullCountText(found)} wallets used it for the first time; on the median day they were ${pctText(newShare)} of its users.`}`,
      caption,
      note: `Source ${sources.cite("history", `Hyperliquid, daily files of the fills of this builder, kept by Liquid Terminal${readNote(data.history.readAt)}.`)}.`,
      figure: <ReportTable caption={caption} columns={columns} rows={newest} rowId={(row) => row.month} />,
    });
  }

  const markets = data.markets.data;
  if (markets && markets.rows.length > 0) {
    const first = markets.rows[0];
    const columns: DataTableColumn<BuilderCodesMarketRow>[] = [
      { id: "m", header: "Market", width: "minmax(84px,1fr)", cell: (row) => <span className="mono">{row.coin}</span> },
      { id: "f", header: "Builder fees", width: "minmax(72px,auto)", numeric: true, cell: (row) => usdText(row.builderFees) },
      { id: "s", header: "Share", width: "minmax(48px,auto)", numeric: true, cell: (row) => reasoned(row.shareOfBuilderFees, pctText) },
      { id: "v", header: "Volume", width: "minmax(60px,auto)", numeric: true, cell: (row) => usdText(row.volume) },
      { id: "u", header: "Users", width: "minmax(48px,auto)", numeric: true, cell: (row) => fullCountText(row.users) },
    ];
    const caption = `${fullCountText(markets.rows.length)} of its ${fullCountText(markets.total)} markets, by builder fees`;
    chapters.push({
      id: "markets",
      subject: "Markets",
      title: first.shareOfBuilderFees.value === null ? `Its first market is ${first.coin}` : `${first.coin} brought ${pctText(first.shareOfBuilderFees.value)} of its fees`,
      text: "The data source lists the markets by builder fees. A share is a part of this builder's own fees.",
      caption,
      note: `Source ${builderSource()}.`,
      figure: <ReportTable caption={caption} columns={phone ? columns.filter((column) => column.id !== "u") : columns} rows={markets.rows} rowId={(row) => row.coin} />,
    });
  }

  const users = data.users.data;
  if (users && users.rows.length > 0) {
    const columns: DataTableColumn<BuilderCodesUserRow>[] = [
      { id: "w", header: "Wallet", width: "minmax(104px,1fr)", cell: (row) => <span className="mono">{truncateAddress(row.address)}</span> },
      { id: "f", header: "Builder fees", width: "minmax(72px,auto)", numeric: true, cell: (row) => usdText(row.builderFees) },
      { id: "v", header: "Volume", width: "minmax(60px,auto)", numeric: true, cell: (row) => usdText(row.volume) },
      { id: "x", header: "Fills", width: "minmax(48px,auto)", numeric: true, cell: (row) => countText(row.fills) },
    ];
    const caption = `Its ${fullCountText(users.rows.length)} largest users, by builder fees`;
    chapters.push({
      id: "users",
      subject: "Largest users",
      title: `Its largest user paid ${usdText(users.rows[0].builderFees)} in builder fees`,
      text: "The ranking is the data source's own.",
      caption,
      note: `Source ${usersSource()}.`,
      figure: <ReportTable caption={caption} columns={columns} rows={users.rows} rowId={(row) => row.address} />,
    });
  }

  return <BuilderCodesSheet kicker="Builder codes · Builder" deck={`Fees, markets and largest users of this builder over ${window}, from the last read of the data source.`} readAt={readAt} chapters={chapters} sources={sources.list()} />;
}
