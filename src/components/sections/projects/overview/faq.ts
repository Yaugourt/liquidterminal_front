import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the Projects Overview. The answers say how the page reads the directory, nothing a panel does not do.
 * No third party is named: the index is "a third-party index".
 */
export const PROJECTS_FAQ: readonly FaqEntry[] = [
  {
    q: "What is the directory?",
    a: "A list of apps, tools and teams that build on Hyperliquid, kept by Liquid Terminal. A row says that a project exists and where to find it. It is a list, not a ranking, and being listed is not an endorsement: we do not rate or audit projects.",
  },
  {
    q: "Why do the counts say rows, not projects on Hyperliquid?",
    a: "The directory is incomplete by nature. Every figure of this page counts rows of our list, never the size of the ecosystem.",
  },
  {
    q: "Who writes a row?",
    a: "A moderator, by hand or through an import. Visitors cannot add a project to the directory yet; the description of a row is not shown while its author is not recorded.",
  },
  {
    q: "Why do the creation dates come in batches?",
    a: "Rows were added by imports: a hundred rows can be written in a minute. A creation day is the day a row entered our list, not the day the project launched, so the page draws no growth curve.",
  },
  {
    q: "What is a category?",
    a: "A label of the list. Spelling variants of the same label are merged. A project can carry two categories and then counts in both, so the shares do not add up to 100 %. No definition is written for a category yet.",
  },
  {
    q: "Where do the TVL and the fees come from?",
    a: "From a third-party index of protocols, public and free, read through Liquid Terminal. They are not measured by Liquid Terminal, they are labelled as such with their read time, and they are never added up across projects. Both figures are on Hyperliquid only. The fees are those its users paid, not what the project keeps. For a lending market the TVL is what was deposited less what is borrowed: more borrowing lowers it with no deposit leaving.",
  },
  {
    q: "Why compare a project with HYPE?",
    a: "TVL is written in dollars. A project that holds HYPE gains value when HYPE rises, with no new deposit. The change of HYPE over the same 30 days says how much of a change the price alone explains. A project that holds stablecoins does not follow HYPE: compare it with zero. The page does not know what each project holds. So week by week a project has gained only when its TVL is up in dollars and in HYPE, and lost only when it is down in both; when the two disagree, HYPE's price alone may explain the change. That is a change of value, not a count of deposits: a project that holds BTC or ETH can be up in both only because that coin rose.",
  },
  {
    q: "Which projects are in the 30 day comparison?",
    a: "The rows linked to the index with value on Hyperliquid now and at least $100,000 there 30 days earlier. Both ends are 00:00 UTC. The histories are read once a day; a project whose figure is missing on one of the two days is counted, not drawn.",
  },
  {
    q: "How is a project linked to the index?",
    a: "By a key a moderator typed on the row, never by its name. When the index groups several products of one parent, the row says how many products its figure adds up.",
  },
  {
    q: "Why is a TVL missing?",
    a: "The row is not linked to the index, the index gives no figure, or the figure is under $1,000, which the page does not show. The change over 7 days is computed from the days Liquid Terminal stores, at 00:00 UTC, on Hyperliquid alone; it is missing when one of the two days is not stored or the TVL was under $1,000 at the start.",
  },
  {
    q: "Why is no other section linked?",
    a: "A project is linked to a builder code, a HIP-3 market, a vault, a validator, a token or a DAT entity only through a written link with its proof. None is kept yet, so nothing is shown rather than a guess.",
  },
  {
    q: "Why are the websites not checked?",
    a: "Liquid Terminal does not check the websites of the projects yet. A site is listed, not known to answer.",
  },
  {
    q: "How fresh are the figures?",
    a: "The page asks again every 5 minutes. The directory changes only when a moderator writes; the figures of the index carry their own read time.",
  },
];
