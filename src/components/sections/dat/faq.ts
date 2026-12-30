import type { FaqEntry } from "@/components/socle/Faq";

export const DAT_FAQ: readonly FaqEntry[] = [
  { q: "What is a DAT?", a: "A digital asset treasury is a company that holds an asset, here HYPE, as part of its reserves. This page lists the public ones that say, in a document, how much they hold." },
  { q: "Is a figure a live balance?", a: "No. A statement is a figure a company wrote in a document, as of a day. It does not move until the next document. Every row shows its day and its age." },
  { q: "What does \"about\" mean?", a: "The document writes a rounded figure, or says \"approximately\". The figure is shown with the digits it really has. A change computed from such a figure is rounded the same way and marked \"about\" too." },
  { q: "Why is the sum not a total?", a: "Each company reports on its own schedule, so the latest statements are of different days. They are also of different kinds: some count liquid staking tokens, some are rounded. The sum adds them as they are and says so." },
  { q: "What does \"Gross HYPE\" count?", a: "It is the term one company uses: its own HYPE plus lines of liquid staking tokens, added in its reconciliation table. No rate is read here to turn a liquid staking token into HYPE: the figure is the company's." },
  { q: "What is computed on this page?", a: "The sum, the change between two statements of one company and that change per day, the shares of the supply and the dollar values. The shares and the values are estimates: they put a figure of a past day against the supply and the HYPE/USDC price read now." },
  { q: "Where does the cost come from?", a: "From the company, in the same document as the figure, and only when it covers the whole amount. It is never recalculated. When the document gives none, the page says it is not published." },
  { q: "How is the price set against the cost?", a: "The daily close of HYPE is drawn with the cost each company states, from the day it is stated for. The line holds that cost until the company states another one: what it paid in between is not known. A company that states no cost each has no line, and is named." },
  { q: "Why does the value jump on some days?", a: "The value adds the last figures stated by each day and prices them at the close of HYPE that day. On the day of a new figure the line moves by the whole change at once: it is a document, not the market. The company may have bought or sold on any day since its previous figure." },
  { q: "How is the HYPE a day worked out?", a: "The change between two statements of one company, over the days between them. It is an average: no document says how the holdings moved in between, nor whether a change is a purchase, a sale or a reward." },
  { q: "What is not counted?", a: "Announced purchases, financings and authorised programmes. A row exists only when a document says the company holds the amount. No wallet is compared: the documents read give no address." },
  { q: "Who keeps the table?", a: "Liquid Terminal, by hand: each row is entered from a public document, with its link, its day and its sentence. A document published after the last check is not here yet." },
];
