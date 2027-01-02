"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DataTable } from "@/components/socle/DataTable";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Deployers, Hip4DeployerTableRow } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, readNote, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { collateralText, contractsText } from "../../shared/labels";
import { DeployerName, deployerLabel } from "../../shared/DeployerName";
import { Dash, Words } from "../../shared/cells";
import { TwoLine } from "../cells";
import { deployerScale, gapText, plural, WHY } from "../labels";
import { BAR_FLOOR, columnEmpty, delegationLines, linesThatDiffer, measureValue, oldestReadAt, rankRows, shareMeasure, shareOf, type DelegationLine, type Measure } from "../model";
import { buildHip4DeployersReport, REPORT_ANCHORS } from "./model";
import { ratioText } from "../../deployer/labels";
import { perLocked } from "../charts-model";

/** Under this width of its box a table of the Report puts the secondary figures under the main ones. */
const NARROW = 540;

const chapterNote = (text: string, sources: readonly number[]) => `${text} Source${sources.length > 1 ? "s" : ""} ${sources.join(" and ")}.`.trim();

/** A registry name on paper; the protocol carries an asterisk, since it is not an entry of the registry. */
const reportName = (row: Hip4DeployerTableRow) => (
  <span>
    <DeployerName deployer={row.deployer} listed={row.inRegistry} />
    {!row.inRegistry && " *"}
  </span>
);

const contractsCell = (row: Hip4DeployerTableRow) => (row.contracts24h === null ? <NoData reason={WHY.contracts.reason} /> : contractsText(row.contracts24h));
const collateralCell = (row: Hip4DeployerTableRow) => (row.collateralUsdc === null ? <NoData reason={WHY.collateral.reason} /> : collateralText(row.collateralUsdc));
const delegatesCell = (row: Hip4DeployerTableRow) => (row.delegates === null ? <Dash why={row.inRegistry ? WHY.delegations : WHY.noDelegation} /> : formatCount(row.delegates));
/** Contracts of 24 h for each USDC locked; a dash with nothing locked or a figure not read. */
function lockedCell(row: Hip4DeployerTableRow) {
  const [drawn] = perLocked([row]).rows;
  return drawn ? ratioText(drawn.ratio) : <NoData reason="No ratio: no USDC locked, or a figure not read" />;
}

function scaleCell(row: Hip4DeployerTableRow) {
  const scale = deployerScale(row.feeScale, row.marketsOpen);
  if (scale === null) return <Dash why={WHY.noMarket} />;
  // "Not written" says it all: the count of its markets is in the column beside it.
  return row.feeScale?.min === null ? <Words>{scale.main}</Words> : <TwoLine main={scale.main} sub={scale.sub} />;
}

/** Table 1: every deployer, its open markets, contracts, collateral, delegated addresses and fee scale. */
function DeployersTable({ rows }: { rows: readonly Hip4DeployerTableRow[] }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const narrow = boxWidth > 0 && boxWidth < NARROW;
  const columns = useMemo(() => {
    const anyContracts = !columnEmpty(rows, (row) => row.contracts24h);
    const anyCollateral = !columnEmpty(rows, (row) => row.collateralUsdc);
    const list: Array<FitColumn<Hip4DeployerTableRow> | false> = narrow
      ? [
          { id: "name", header: "Deployer", width: track(76, true), need: 76, fold: 0, cell: (row) => <TwoLine end={false} main={reportName(row)} sub={plural(row.marketsOpen, "market", "markets")} /> },
          anyContracts
            ? { id: "contracts", header: "Contracts, 24h", width: track(100), need: 100, fold: 0, numeric: true, cell: (row) => <TwoLine main={contractsCell(row)} sub={row.collateralUsdc === null ? undefined : `${collateralText(row.collateralUsdc)} USDC`} /> }
            : anyCollateral && { id: "collateral", header: "USDC", width: track(80), need: 80, fold: 0, numeric: true, cell: collateralCell },
          { id: "fee", header: "Fee scale", width: track(112), need: 112, fold: 0, numeric: true, cell: scaleCell },
        ]
      : [
          { id: "name", header: "Deployer", width: track(68, true), need: 68, fold: 0, cell: reportName },
          { id: "markets", header: "Markets", width: track(56), need: 56, fold: 0, numeric: true, cell: (row) => formatCount(row.marketsOpen) },
          anyContracts && { id: "contracts", header: "Contracts, 24h", width: track(96), need: 96, fold: 0, numeric: true, cell: contractsCell },
          anyCollateral && { id: "collateral", header: "Collateral, USDC", width: track(108), need: 108, fold: 0, numeric: true, cell: collateralCell },
          anyContracts && anyCollateral && { id: "locked", header: "Per USDC", width: track(64), need: 64, fold: 2, numeric: true, cell: lockedCell },
          !columnEmpty(rows, (row) => row.delegates) && { id: "delegated", header: "Delegated", width: track(68), need: 68, fold: 1, numeric: true, cell: delegatesCell },
          { id: "fee", header: "Fee scale", width: track(110), need: 110, fold: 0, numeric: true, cell: scaleCell },
        ];
    return fitColumns(list.filter((column): column is FitColumn<Hip4DeployerTableRow> => column !== false), boxWidth);
  }, [rows, narrow, boxWidth]);
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="The deployers of the registry and Protocol" columns={columns} rows={rows} rowId={(row) => row.deployer} rowHeight={38} />
    </div>
  );
}

/** Table 2: the delegated addresses of each deployer; where the rights differ is written under the table, in full. */
function DelegationsTable({ lines, permissions }: { lines: readonly DelegationLine[]; permissions: number }) {
  const columns = useMemo(
    (): Array<FitColumn<DelegationLine>> => [
      { id: "name", header: "Deployer", width: track(70, true), need: 70, fold: 0, cell: (line) => <DeployerName deployer={line.deployer} /> },
      { id: "count", header: "Addresses", width: track(80), need: 80, fold: 0, numeric: true, cell: (line) => (line.distinct === null ? <NoData reason={WHY.delegations.reason} /> : formatCount(line.distinct)) },
      {
        id: "every",
        header: "Held by all of them",
        width: track(132),
        need: 132,
        fold: 0,
        numeric: true,
        cell: (line) =>
          line.heldByAll === null ? (
            <Dash why={line.distinct === null ? WHY.delegations : WHY.noAddress} />
          ) : (
            <Words>{line.gaps.length === 0 ? "Every permission" : `${formatCount(line.heldByAll)} of ${plural(permissions, "permission", "permissions")}`}</Words>
          ),
      },
    ],
    [permissions],
  );
  const differ = linesThatDiffer(lines);
  return (
    <>
      <DataTable caption="Delegated addresses and the rights all of them hold, by deployer" columns={columns} rows={lines} rowId={(line) => line.deployer} rowHeight={30} />
      {differ.length > 0 && (
        <ul className="mt-2 space-y-1 text-[13px] leading-5 text-text-secondary" data-rights-gaps>
          {differ.map((line) => (
            <li key={line.deployer}>
              <span className="mono text-text-primary">{deployerLabel(line.deployer)}</span>: {line.gaps.map((gap) => gapText(gap, line.distinct ?? 0)).join("; ")}.
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Each deployer's part of the contracts, or of the open markets. */
function ShareFigure({ data, measure }: { data: Hip4Deployers; measure: Measure }) {
  const rows = rankRows(data.table.data?.rows ?? [], measure);
  const figures = data.shares.data ? shareMeasure(data.shares.data, measure) : null;
  if (!figures) return null;
  return (
    <RankBar
      caption={measure === "contracts" ? "Contracts traded in 24 hours, by deployer and Protocol" : "Open markets by deployer and Protocol"}
      head={["Deployer", "", measure === "contracts" ? "Contracts, 24h" : "Markets", "Share"]}
      max={1}
      rows={rows.map((row) => {
        const value = measureValue(row, measure);
        const share = shareOf(figures, row.deployer);
        return {
          id: row.deployer,
          label: reportName(row),
          segments: share !== null && share >= BAR_FLOOR ? [{ value: share, tone: "hip3" as const }] : [],
          value: value === null ? <NoData reason={WHY.contracts.reason} /> : measure === "contracts" ? contractsText(value) : formatCount(value),
          share: share === null ? <NoData reason={WHY.share.reason} /> : pctText(share),
        };
      })}
    />
  );
}

/**
 * The Report of the HIP-4 Deployers tab: the same page written on paper, from the answer the screen already holds (no
 * second read). A title, the findings, the share of the section beside them, the table of the deployers, the delegations,
 * then the method and the numbered sources. A block that was not read leaves its chapter unwritten.
 */
export function Hip4DeployersReport({ data, onRetry }: { data: Hip4Deployers; onRetry: () => void }) {
  const model = useMemo(() => buildHip4DeployersReport(data), [data]);
  const readAt = oldestReadAt(data);
  if (model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No deployer to report" />;

  const rows = data.table.data ? rankRows(data.table.data.rows, data.table.data.rows.some((row) => row.contracts24h !== null) ? "contracts" : "markets") : [];
  const measure: Measure = rows.some((row) => row.contracts24h !== null) ? "contracts" : "markets";

  const sources = createSourceList();
  const listSource = () => sources.cite("list", `Hyperliquid, registry of deployers, outcome markets and delegations, read through Liquid Terminal${readNote(data.asOf.marketsAt)}.`);
  const contextsSource = () => sources.cite("contexts", `Hyperliquid, 24 hour volume and tokens in circulation of each outcome, read through Liquid Terminal${readNote(data.asOf.contextsAt)}.`);
  const hasContexts = rows.some((row) => row.contracts24h !== null || row.collateralUsdc !== null);

  let figure: ReactNode;
  if (data.shares.data && rows.length > 0) {
    const cited = measure === "contracts" ? [listSource(), contextsSource()] : [listSource()];
    figure = (
      <ReportFigure
        label="Figure 1"
        caption={measure === "contracts" ? "Contracts traded in 24 hours, by deployer" : "Open markets, by deployer"}
        note={chapterNote(measure === "contracts" ? "Contracts, not dollars. No bar is drawn under 1%." : "No bar is drawn under 1%.", cited)}
      >
        <ShareFigure data={data} measure={measure} />
      </ReportFigure>
    );
    // The two measures rank the deployers differently: the markets a deployer opens, and what trades on them.
    if (measure === "contracts" && data.shares.data.markets.parts.length > 0) {
      figure = (
        <div className="space-y-8">
          {figure}
          <ReportFigure label="Figure 2" caption="Open markets, by deployer" note={chapterNote("No bar is drawn under 1%.", [listSource()])}>
            <ShareFigure data={data} measure="markets" />
          </ReportFigure>
        </div>
      );
    }
  }

  let table = 0;
  const drawn = model.chapters.map((chapter) => {
    if (chapter.id === "deployers") {
      const cited = hasContexts ? [listSource(), contextsSource()] : [listSource()];
      return {
        chapter,
        figure: (
          <ReportFigure label={`Table ${++table}`} caption="The deployers of the registry and Protocol" note={chapterNote("* Not an entry of the registry. Contracts are not dollars; collateral is Liquid Terminal's own method. Per USDC: contracts of 24 hours for each USDC locked. A fee scale is counted on outcomes.", cited)}>
            <DeployersTable rows={rows} />
          </ReportFigure>
        ),
      };
    }
    const delegations = data.delegations.data;
    return {
      chapter,
      figure: delegations ? (
        <ReportFigure label={`Table ${++table}`} caption="Delegated addresses, by deployer" note={chapterNote("", [listSource()])}>
          <DelegationsTable lines={delegationLines(delegations)} permissions={delegations.permissions.length} />
        </ReportFigure>
      ) : undefined,
    };
  });

  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker="HIP-4 · Deployers" title={model.title} deck={model.deck} readAt={new Date(readAt)} findings={model.findings} figure={figure} sources={sources.list()}>
        {drawn.map(({ chapter, figure: body }, index) => (
          <div key={chapter.id}>
            {chapter.part && <h2 className="mt-12 text-[22px] font-semibold leading-7">{chapter.part}</h2>}
            <ReportChapter id={REPORT_ANCHORS[chapter.id]} n={index + 1} subject={chapter.subject} title={chapter.title} figure={body}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <section id={REPORT_ANCHORS.method} aria-label="Method" className="mt-10 grid scroll-mt-24 grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
          <div className="col-start-2 max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">
            {model.method.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
