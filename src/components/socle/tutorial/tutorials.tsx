import { HL_SECTIONS, type SectionId } from "@/lib/sidebar-config";
import { DEMO_TUTORIAL } from "../demo/demo-tutorial";
import { FundingArt, LeverageArt, LiquidationArt, NoEndArt, TwoKindsArt } from "./perpetuals-art";
import type { SectionTutorialContent } from "./types";

/**
 * The tutorial of every section, in one place: what a first-time visitor
 * reads, as data. A section adds its entry here, written from the structure
 * document (3 to 5 screens, English), and bumps `version` after a rewrite so
 * that everyone sees it once more. An entry is shown only once its section is
 * rebuilt (`preview` or `v2`) in the registry of `sidebar-config.ts`.
 */
const SECTION_TUTORIALS: Partial<Record<SectionId, SectionTutorialContent>> = {
  perpetuals: {
    version: 1,
    kicker: "Perpetuals",
    steps: [
      {
        title: "A perpetual is a bet on a price, with no end date.",
        body: (
          <>
            A perpetual is a contract that follows the price of an asset and <b>never expires</b>. You go long if you expect the price to rise, short if you expect it to fall, and you hold the position as long as you want.
          </>
        ),
        art: NoEndArt,
        artLabel: "A perpetual follows the price with no end; a dated contract stops at its expiry.",
      },
      {
        title: "Leverage multiplies the move, and the risk.",
        body: (
          <>
            With $1,000 of margin at 10x, you hold a $10,000 position. Each 1% move in the price is <b>10% of your margin</b>. If the price goes far enough against you, the position is closed before the margin is gone.
          </>
        ),
        art: LeverageArt,
        artLabel: "1,000 dollars of margin holds a 10,000 dollar position at 10x; the liquidation comes before the margin is gone.",
      },
      {
        title: "Funding keeps the perp close to the real price.",
        body: (
          <>
            Traders pay each other to pull the perp back toward the reference price. On Hyperliquid the payment is made <b>every hour</b>: when the perp trades above, longs pay shorts; when it trades below, shorts pay longs.
          </>
        ),
        art: FundingArt,
        artLabel: "Perp above the reference: longs pay shorts. Perp below: shorts pay longs.",
      },
      {
        title: "When the margin runs out, the position is liquidated.",
        body: (
          <>
            When the price reaches the liquidation price, the position is <b>closed on the order book</b>. If the book cannot take it, a <b>liquidation vault</b> takes it over.
          </>
        ),
        art: LiquidationArt,
        artLabel: "The price falls to the liquidation level; the position is closed on the book or taken by the liquidation vault.",
      },
      {
        title: "Two kinds of perps on Hyperliquid.",
        body: (
          <>
            Native markets are listed by Hyperliquid. HIP-3 markets are opened by builders who stake HYPE, and bring <b>stocks, indices, commodities and currencies</b>. Both trade the same way, and this section counts them together.
          </>
        ),
        art: TwoKindsArt,
        artLabel: "Native markets listed by Hyperliquid; HIP-3 markets opened by builders who stake HYPE.",
      },
    ],
  },
};

/** Prefix of the ids the `/socle` page uses to preview a written tutorial of a section that is not rebuilt yet. */
const PREVIEW_PREFIX = "preview:";

/** The preview ids of every written section tutorial, for the demo page. */
export const TUTORIAL_PREVIEW_IDS: readonly string[] = Object.keys(SECTION_TUTORIALS).map((id) => `${PREVIEW_PREFIX}${id}`);

/**
 * The tutorial a page may show: its entry, when it exists and the section is
 * rebuilt (`v2`). The `/socle` demo has its own, and previews the written ones
 * (`preview:perpetuals`). A legacy section has none, so its page gets no "?"
 * button and nothing opens by itself.
 */
export function tutorialFor(id: string): SectionTutorialContent | null {
  if (id === "demo") return DEMO_TUTORIAL;
  if (id.startsWith(PREVIEW_PREFIX)) return SECTION_TUTORIALS[id.slice(PREVIEW_PREFIX.length) as SectionId] ?? null;
  const section = HL_SECTIONS.find((s) => s.id === id);
  return section && section.status !== "legacy" ? (SECTION_TUTORIALS[section.id] ?? null) : null;
}
