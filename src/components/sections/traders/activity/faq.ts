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
    q: "How are the days of the week compared?",
    a: "Each sample counts the 24 hours before it, so the last sample of a UTC day covers that day and no other: that is the dot. The tick is the median of the weekday, so one exceptional day does not move it. A day without its last sample is left out. It describes the samples kept and predicts nothing.",
  },
  {
    q: "Is the most active list every active address?",
    a: "No. The data source gives at most 100 rows per window, the addresses with the most fills. The panel says \"rows read\", never a count of active addresses.",
  },
  {
    q: "What is a normal day?",
    a: "The panel sets each closed UTC day against the median of the same weekday over the days before it, so a Sunday is judged against Sundays. A day is judged only once enough of the same weekday are stored. The difference is a percentage of that median, not a forecast.",
  },
  {
    q: "What does the BTC panel compare?",
    a: "For each closed UTC day, the move of BTC from the close before to its own close, up or down alike, with the number of addresses that traded that day. The figures give the median count of the days with the smaller moves and of the days with the larger ones. The two happen on the same day: that does not say which one causes the other.",
  },
  {
    q: "What do fills and volume say together?",
    a: "Each dot is one address of the most active list, by its number of fills and its volume in the window. The volume over the fills is its average trade: small trades sent many times and few large ones do not sit in the same place.",
  },
];
