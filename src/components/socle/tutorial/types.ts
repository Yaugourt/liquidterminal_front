import type { ReactNode } from "react";

/** The pixel size of the drawing area: a drawing is laid out for it, so a phone gets its own layout. */
export interface TutorialArtSize {
  width: number;
  height: number;
}

export interface TutorialStep {
  /** The one sentence of the screen, 26 px. */
  title: string;
  /** One to three short sentences. `<b>` marks the words to remember. */
  body: ReactNode;
  /** The drawing, as the children of an `<svg>` of `width` x `height`. Tokens only (`fill-text-primary`, ...). */
  art: (size: TutorialArtSize) => ReactNode;
  /** Text alternative of the drawing. */
  artLabel: string;
}

/** What a section says to a first-time visitor: 3 to 5 screens. */
export interface SectionTutorialContent {
  /** Bump it after a rewrite: everyone sees the tutorial once more. */
  version: number;
  /** The name before the count: "Perpetuals, 1 of 5". */
  kicker: string;
  steps: readonly TutorialStep[];
}
