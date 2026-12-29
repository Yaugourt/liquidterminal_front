"use client";

import { ReportChapter } from "@/components/socle/ReportSheet";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { SOURCES } from "@/components/socle/sources";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Calibration, CalibrationBucket } from "@/services/hip4/calibration";
import { readNote, ReportFigure, ReportTable } from "../../../perpetuals/shared/report-parts";
import { bandText, cameTrueShare, leadBand, leftText, percentText, questionsText, shareText } from "../calibration";
import { CalibrationPlot } from "../panels/CalibrationPlot";

const COLUMNS: DataTableColumn<CalibrationBucket>[] = [
  { id: "odds", header: "Odds of Yes", width: "minmax(0,1fr)", cell: (row) => bandText(row) },
  { id: "share", header: "Came true", width: "88px", numeric: true, cell: (row) => shareText(cameTrueShare(row)) },
  { id: "questions", header: "Questions", width: "88px", numeric: true, cell: (row) => formatCount(row.questions) },
  { id: "mean", header: "Mean odds", width: "88px", numeric: true, cell: (row) => shareText(row.meanOdds) },
];

export const CALIBRATION_ANCHOR = "hip4-settled-report-calibration";

/** The sentence of the finding. Null while there is no firm band: the chapter is then left out. */
export function calibrationFinding(calibration: Calibration | null): string | null {
  const data = calibration?.block.data;
  const band = data ? leadBand(data) : null;
  const share = band ? cameTrueShare(band) : null;
  if (!band || share === null) return null;
  return `Odds of ${bandText(band)} came true ${percentText(share)} of the time, over ${questionsText(band.questions)}`;
}

export const calibrationSource = (calibration: Calibration) => `${SOURCES.hypedexer.label}, the trades of each settled outcome one hour before its close, set against its settlement on Hyperliquid${readNote(calibration.block.readAt)}.`;

/** `source` is its number in the list. The odds of the settled questions against how often they came true. */
export function CalibrationChapter({ calibration, source, n, table }: { calibration: Calibration; source: number; n: number; table: number }) {
  const data = calibration.block.data;
  const title = calibrationFinding(calibration);
  if (!data || !title) return null;
  const left = leftText(data);
  return (
    <ReportChapter
      id={CALIBRATION_ANCHOR}
      n={n}
      subject="Odds against results"
      title={title}
      figure={
        <ReportFigure label={`Table ${table}`} caption="Settled questions by the odds one hour before the close" note={`A band under ${questionsText(data.minPerPoint)} is an open ring and is not firm. Source ${source}.`}>
          <CalibrationPlot data={data} />
          <ReportTable caption="Settled questions by the odds one hour before the close" columns={COLUMNS} rows={data.buckets.filter((bucket) => bucket.questions > 0)} rowId={(row) => String(row.from)} />
        </ReportFigure>
      }
    >
      <p>{`${questionsText(data.questions)} with odds, one per outcome: Yes and No are one question. The odds are the last trade from 2 h to 1 h before the closing time.${left ? ` Left out: ${left}.` : ""}${data.pending > 0 ? ` ${formatCount(data.pending)} outcomes are still to be read.` : ""}`}</p>
    </ReportChapter>
  );
}
