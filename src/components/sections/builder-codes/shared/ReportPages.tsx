"use client";

import type { ReactNode } from "react";
import { PageSection } from "@/components/common";
import { ReportChapter, ReportSheet, type ReportSource } from "@/components/socle/ReportSheet";
import { ReportFigure } from "../../perpetuals/shared/report-parts";

export interface ReportPage {
  id: string;
  subject: string;
  title: string;
  text: string;
  caption: string;
  note: string;
  figure: ReactNode;
}

/** The sheet of a Builder codes Report: one chapter and one table per block that was read, the first title as the headline. */
export function BuilderCodesSheet({ kicker, deck, readAt, chapters, sources }: { kicker: string; deck: string; readAt: number; chapters: ReportPage[]; sources: ReportSource[] }) {
  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker={kicker} title={chapters[0].title} deck={deck} readAt={new Date(readAt)} findings={chapters.map((chapter) => ({ id: `report-${chapter.id}`, text: chapter.title }))} sources={sources}>
        {chapters.map((chapter, index) => (
          <div key={chapter.id}>
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={<ReportFigure label={`Table ${index + 1}`} caption={chapter.caption} note={chapter.note}>{chapter.figure}</ReportFigure>}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
      </ReportSheet>
    </PageSection>
  );
}
