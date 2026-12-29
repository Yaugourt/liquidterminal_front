import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Builder codes Trends tab. The answers say how the page reads the figures, nothing a panel does not do. */
export const BUILDER_CODES_TRENDS_FAQ: readonly FaqEntry[] = [
  {
    q: "Where do the days come from?",
    a: "Hyperliquid publishes, once a day, a file of every fill that carried a builder code, builder by builder. Liquid Terminal reads those files for the builders it tracks and keeps one line per builder and day. The page draws that history.",
  },
  {
    q: "What is a hatched day?",
    a: "A day that was not read: its file was not out yet, was being read again, or its total was under 5 % of the median of the 60 read days before it, which says the read is partial. It is hatched and counted as missing, never drawn as zero and never joined to its neighbours.",
  },
  {
    q: "Why do the recent windows sit apart?",
    a: "The 24 hour, 7 day and 30 day figures come from another source, the data source's rolling windows, which end now. The daily history counts whole UTC days read from the files. The two are not added or compared, so they are kept in separate panels.",
  },
  {
    q: "Why is there no change for the last 7 days?",
    a: "The figures of the previous week that the data source returns are not verified yet. Until they are, the page gives the 7 day total and no change.",
  },
  {
    q: "What does the fee rate say?",
    a: "The builder fees of a day divided by the volume of the same fills, from Hyperliquid's daily files. 1 basis point is $1 on a $10,000 trade. An app that charges everyone the same rate sits on one point; one that spreads has several rates, or several kinds of market. The exchange's own trading fee is not in it.",
  },
  {
    q: "Why does an app pass 10 basis points?",
    a: "Hyperliquid's documentation allows a builder at most 10 basis points on perpetuals and 100 on spot. The files are read as one figure per builder and day, with perpetuals, spot and outcome markets together, so a day above 10 is not made of perpetuals alone. Buying on spot carries no builder fee, which pulls the figure down.",
  },
  {
    q: "What is a builder-user pair?",
    a: "One user who traded through one builder on one day. The page adds them over builders, so a user who used two builders counts twice. It is a measure of activity, not a count of users.",
  },
  {
    q: "What does active builders count?",
    a: "The builders of the tracked table with at least one fill on the day. A builder that is not tracked is not counted.",
  },
  {
    q: "What does the concentration measure?",
    a: "Each day, the share of that day's builder fees held by the 1, 5 and 10 builders that earned the most that day, out of all the builders of the tracked table. The largest builders can change from one day to the next.",
  },
  {
    q: "Why are some weeks without figures?",
    a: "A week runs Monday to Sunday, UTC. A week has figures only when all seven days were read, and its change is given only against a complete week. The weeks that are not complete are listed on one line.",
  },
  {
    q: "Why does a builder show only an address?",
    a: "A builder is named by the code it registered. A builder with no code, or a code the site does not show, appears by its address.",
  },
  {
    q: "Why is volume not on this page?",
    a: "The files and the data source do not count volume the same way, so a daily volume would not match the volume of the other pages. It is used once, under the fee rates, where the fees and the volume come from the same fills.",
  },
];
