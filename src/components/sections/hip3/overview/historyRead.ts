"use client";

import { useReadState } from "../../perpetuals/shared/read";
import { useHip3History, type Hip3HistoryRange } from "@/services/hip3";

/** The read of the history of one window other than the 30 days of the overview, once, when it is mounted. */
export function useHistoryRead(range: Hip3HistoryRange) {
  return useReadState(useHip3History(range));
}
