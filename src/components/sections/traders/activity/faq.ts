import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Traders Activity: what the counts count, never who is counted. */
export const ACTIVITY_FAQ: readonly FaqEntry[] = [
  {
    q: "What is an active trader here?",
    a: "An address with at least one fill (an executed order) in the window, as the data source counts them. An address is not a person: one person can hold many, and one address can be a vault or a protocol.",
  },
  {
    q: "Where does the hourly line come from?",
    a: "Once an hour the API stores the data source's count of addresses that traded in the 24 hours before. The line is those samples. The sample of the current hour is rewritten until the hour ends, so it is drawn but kept out of the change, the peak and the low.",
  },
  {
    q: "Why does the line have holes?",
    a: "Some hours have no sample, when the API could not read the count. A missing hour stays empty: the line never joins two samples across a gap, and the legend gives the number of hours missing.",
  },
  {
    q: "What is \"All kept\"?",
    a: "Every hourly sample the API has stored, since its first one. It is not a full history of Hyperliquid: the legend says the date of the first sample.",
  },
  {
    q: "How is the weekday view made?",
    a: "Each sample counts the 24 hours before it, so the last sample of a UTC day covers that day and no other: that is the dot. The tick is the median of the weekday, so one exceptional day does not move it. A day without its last sample is left out. It describes the samples kept and predicts nothing.",
  },
  {
    q: "Is the most active list every active address?",
    a: "No. The data source gives at most 100 rows per window, the addresses with the most fills. The panel says \"rows read\", never a count of active addresses.",
  },
];
