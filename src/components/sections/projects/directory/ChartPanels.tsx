"use client";

import Link from "next/link";
import { useCallback, useMemo } from "react";
import { HeatGrid } from "@/components/socle/charts/HeatGrid";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { RankBar } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { DirectoryEarner, DirectoryList, ProjectsDirectory } from "@/services/projects";
import { pctText } from "../../hip3/shared/labels";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { INDEX_LABEL, projectsText, usdText } from "../shared/labels";
import { cutName } from "../shared/names";
import { indexNotRead } from "../shared/reasons";

/*
 * What the filtered list says at a glance: which rows hold money, which earn fees, which can be checked. The three read the
 * whole filtered list, not its page, and follow the filters and the search.
 */

type DirectoryRead = ReadState<ProjectsDirectory>;
const pick = (answer: ProjectsDirectory) => answer.list;
const NO_FOOT_SOURCE = [] as const;
const OURS = ["liquidterminal"] as const;
const ROWS = 10;
const BAR_ROW = 28;

const nameLink = (row: { slug: string; title: string }) => (
  <Link href={`/projects/${row.slug}`} title={row.title} className="focus-ring rounded-[2px] hover:underline">
    {cutName(row.title, 18)}
  </Link>
);

/** "of all 462 rows", or "of the 31 rows shown": the population follows the filters. */
const populationText = (list: DirectoryList | null) => (list === null ? "of the list" : list.total === list.listed ? `of all ${projectsText(list.total)}` : `of the ${projectsText(list.total)} shown`);

const holders = (list: DirectoryList) => list.figures ?? [];
/** The rows with fees, a TVL or not: the ones the Overview counts. An older back gives those with a TVL alone. */
const earners = (list: DirectoryList): DirectoryEarner[] =>
  list.earners ?? holders(list).flatMap((row) => (row.fees24h !== null && row.fees24h > 0 ? [{ ...row, fees24h: row.fees24h }] : [])).sort((a, b) => b.fees24h - a.fees24h);
const noHolder = (list: DirectoryList) => holders(list).length === 0;
const noEarner = (list: DirectoryList) => earners(list).length === 0;

/**
 * The panel of a figure of the index. When the index was not read the list is still there, its figures are not: the panel
 * says it could not load, with its Retry, and counts nothing. Its time is that of the index, not that of our list.
 */
function useIndexFigures(read: DirectoryRead, isEmpty: (list: DirectoryList) => boolean) {
  const state = useBlockPanel(read, pick, { expected: NO_FOOT_SOURCE, isEmpty });
  const unread = indexNotRead(read.data?.list);
  const readAt = read.data?.asOf.indexAt ?? null;
  return { state: unread ? { ...state, status: "error" as const } : { ...state, readAt }, list: unread ? null : (read.data?.list.data ?? null) };
}

/** The rows with a TVL on Hyperliquid, the largest first. A row without one is not in it: that is no figure, not zero. */
export function HoldersPanel({ read }: { read: DirectoryRead }) {
  const { state, list } = useIndexFigures(read, noHolder);
  const rows = list ? holders(list) : [];
  return (
    <Panel
      id="projects-directory-holders"
      title="Which ones hold money?"
      capture={{ filename: "projects-directory-tvl", claim: list ? `${formatCount(rows.length)} ${populationText(list)} report a TVL on Hyperliquid in a third-party index.` : undefined }}
      figures={
        list && (
          <Figures>
            <Figure label="With a TVL" value={formatCount(rows.length)} sub={populationText(list)} />
          </Figures>
        )
      }
      legend={<Legend items={[...(rows.length > ROWS ? [{ label: `The ${ROWS} largest` }] : []), { label: "Not listed: no figure, or under $1,000" }, { label: `${INDEX_LABEL}, on Hyperliquid` }]} />}
      emptyLabel="No row of this list has a TVL"
      skeletonSize={ROWS}
      reserveHeight={BAR_ROW * ROWS}
      {...state}
      source={NO_FOOT_SOURCE}
    >
      <RankBar caption="Projects of this list by TVL on Hyperliquid" head={["Project", "", "TVL"]} rowHeight={BAR_ROW} rows={rows.slice(0, ROWS).map((row) => ({ id: row.slug, label: nameLink(row), segments: [{ value: row.hlTvl, tone: "hip3" as const }], value: usdText(row.hlTvl) }))} />
    </Panel>
  );
}

/** The rows that earned fees on Hyperliquid in the last day, the most first. */
export function EarnersPanel({ read }: { read: DirectoryRead }) {
  const { state, list } = useIndexFigures(read, noEarner);
  const rows = useMemo(() => (list ? earners(list) : []), [list]);
  return (
    <Panel
      id="projects-directory-fees"
      title="Which ones earn fees?"
      suffix="24 hours"
      capture={{ filename: "projects-directory-fees", claim: list ? `${formatCount(rows.length)} ${populationText(list)} earned fees on Hyperliquid in the last 24 hours, by a third-party index.` : undefined }}
      figures={
        list && (
          <Figures>
            <Figure label="With fees" value={formatCount(rows.length)} sub={populationText(list)} />
          </Figures>
        )
      }
      legend={<Legend items={[...(rows.length > ROWS ? [{ label: `The first ${ROWS}` }] : []), { label: "Fees paid by users" }, { label: list && !list.earners ? "Among the rows with a TVL" : "With a TVL or not" }, { label: `${INDEX_LABEL}, on Hyperliquid` }]} />}
      emptyLabel="No row of this list reports fees"
      skeletonSize={ROWS}
      reserveHeight={BAR_ROW * ROWS}
      {...state}
      source={NO_FOOT_SOURCE}
    >
      <RankBar caption="Projects of this list by fees over 24 hours on Hyperliquid" head={["Project", "", "Fees 24h"]} rowHeight={BAR_ROW} rows={rows.slice(0, ROWS).map((row) => ({ id: row.slug, label: nameLink(row), segments: [{ value: row.fees24h, tone: "hip3" as const }], value: usdText(row.fees24h) }))} />
    </Panel>
  );
}

// `short` for a third of a page, `tiny` for a third of a small one: the legend spells out what is not a word.
const KINDS = [
  { key: "website", label: "Website", short: "Website", tiny: "Web" },
  { key: "x", label: "X", short: "X", tiny: "X" },
  { key: "discord", label: "Discord", short: "Discord", tiny: "DC" },
  { key: "telegram", label: "Telegram", short: "TG", tiny: "TG" },
] as const;
/** Under this, the box minus the names of the rows leaves less than a "Website" to each of the four columns. */
const TINY_UNDER = 364;
const noContact = (list: DirectoryList) => (list.contacts?.all.rows ?? 0) === 0;

/** Which links the rows list, by category: a pale cell is a category where few projects say how to reach them. A link is listed, not checked. */
export function ContactsPanel({ read }: { read: DirectoryRead }) {
  const state = useBlockPanel(read, pick, { expected: OURS, isEmpty: noContact });
  const list = read.data?.list.data ?? null;
  const contacts = list?.contacts ?? null;
  const rows = useMemo(() => (contacts ? [{ ...contacts.all, label: "All of them" }, ...[...contacts.categories].filter((row) => row.rows > 0).sort((a, b) => b.rows - a.rows).slice(0, ROWS - 1)] : []), [contacts]);
  const paint = useCallback(
    (row: number, column: number) => {
      const counts = rows[row];
      const listed = counts?.[KINDS[column].key] ?? 0;
      return counts && listed > 0 ? { tone: "series" as const, strength: listed / counts.rows } : null;
    },
    [rows]
  );
  const all = contacts?.all ?? null;
  const [box, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const tiny = boxWidth > 0 && boxWidth < TINY_UNDER;
  const shareOf = (row: number, column: number) => pctText(rows[row][KINDS[column].key] / rows[row].rows);
  return (
    <Panel
      id="projects-directory-contacts"
      title="Can I check who runs them?"
      capture={{ filename: "projects-directory-links", claim: all && all.rows > 0 ? `${pctText(all.website / all.rows)} ${populationText(list)} list a website and ${pctText(all.x / all.rows)} an X account.` : undefined }}
      figures={
        all &&
        all.rows > 0 && (
          <Figures>
            <Figure label="List a website" value={pctText(all.website / all.rows)} sub={populationText(list)} />
            <Figure label="List an X account" size="sm" value={pctText(all.x / all.rows)} sub={`${formatCount(all.x)} projects`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Full colour: every row lists it. No cell: none does" }, { label: tiny ? "DC: Discord, TG: Telegram" : "TG: Telegram" }, { label: "Listed, not checked" }, ...(contacts && contacts.categories.length > rows.length - 1 ? [{ label: `The ${rows.length - 1} largest categories` }] : [])]} />}
      emptyLabel="No row in this list"
      skeleton="block"
      reserveHeight={BAR_ROW * ROWS}
      {...state}
    >
      {rows.length > 0 && (
        <div ref={box}>
          <HeatGrid
            rowCount={rows.length}
            columnCount={KINDS.length}
            rowHeight={26}
            rowLabel={(row) => <span title={rows[row].label}>{cutName(rows[row].label, 18)}</span>}
            paint={paint}
            axis={KINDS.map((kind, index) => ({ index, label: tiny ? kind.tiny : kind.short }))}
            label="Part of the projects of each category that list each kind of link"
            describe={(row, column) => `${rows[row].label}, ${KINDS[column].label}: ${shareOf(row, column)}`}
            tip={(row, column) => (
              <>
                <TipTitle>{rows[row].label}</TipTitle>
                <TipLine>
                  <TipFigure label={KINDS[column].label} value={shareOf(row, column)} />
                  <TipFigure label="Rows" value={`${formatCount(rows[row][KINDS[column].key])} of ${formatCount(rows[row].rows)}`} />
                </TipLine>
              </>
            )}
          />
        </div>
      )}
    </Panel>
  );
}
