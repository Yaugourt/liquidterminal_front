import type { Hip4Activity, Hip4ActivityHistory } from "@/services/hip4";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the minute figures the panels share. */
export type Hip4ActivityRead = ReadState<Hip4Activity>;

/** The read of the days and the hours of the day. */
export type Hip4HistoryRead = ReadState<Hip4ActivityHistory>;
