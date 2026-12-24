import { Stroke, Txt, wavePath } from "../tutorial/art";
import type { SectionTutorialContent, TutorialArtSize } from "../tutorial/types";

/** Step 1 of the demo: a line, the thing a page is about. */
function LineArt({ width, height }: TutorialArtSize) {
  const pad = width < 600 ? 20 : 56;
  return (
    <>
      <Txt x={pad} y={height * 0.3} tone="ink">A line</Txt>
      <Stroke d={wavePath(height * 0.55, pad, width - pad)} ink="stroke-text-primary" />
      <Txt x={width - pad} y={height * 0.85} tone="label" anchor="end">Demo drawing</Txt>
    </>
  );
}

/** Step 2 of the demo: two blocks and an arrow, a cause and its effect. */
function BlocksArt({ width, height }: TutorialArtSize) {
  const pad = width < 600 ? 20 : 56;
  const box = (width - 2 * pad - 60) / 2;
  const y = height * 0.35;
  return (
    <>
      <rect x={pad} y={y} width={box} height={56} rx={3} className="fill-surface-2" />
      <Txt x={pad + box / 2} y={y + 33} tone="ink" anchor="middle">Cause</Txt>
      <Stroke d={`M${pad + box + 12} ${y + 28}H${pad + box + 48}m-6-5 6 5-6 5`} ink="stroke-text-primary" width={1.5} />
      <rect x={pad + box + 60} y={y} width={box} height={56} rx={3} className="fill-surface-2" />
      <Txt x={pad + box + 60 + box / 2} y={y + 33} tone="ink" anchor="middle">Effect</Txt>
    </>
  );
}

/** Step 3 of the demo: a row of dots, the step the visitor is on. */
function DotsArt({ width, height }: TutorialArtSize) {
  const gap = 28;
  const x0 = width / 2 - gap;
  return (
    <>
      {[0, 1, 2].map((k) => (
        <circle key={k} cx={x0 + k * gap} cy={height * 0.5} r={7} className={k === 2 ? "fill-brand" : "fill-border-strong"} />
      ))}
      <Txt x={width / 2} y={height * 0.5 + 44} tone="label" anchor="middle">Last screen</Txt>
    </>
  );
}

/**
 * The tutorial of the `/socle` demo page: three screens and drawings of no
 * subject, so that the dialog can be looked at, driven by keyboard and reset
 * without a real section.
 */
export const DEMO_TUTORIAL: SectionTutorialContent = {
  version: 1,
  kicker: "Demo",
  steps: [
    {
      title: "A tutorial is a few screens, one idea each.",
      body: (
        <>
          Three to five screens, one short text each, and a drawing. It opens <b>once</b> on the first visit of a section.
        </>
      ),
      art: LineArt,
      artLabel: "A wandering line, a placeholder drawing.",
    },
    {
      title: "The question mark next to the title opens it again.",
      body: (
        <>
          Press <b>?</b> in the header, any time. Escape closes it, and the arrow keys change screen.
        </>
      ),
      art: BlocksArt,
      artLabel: "Two blocks, a cause and its effect, joined by an arrow.",
    },
    {
      title: "Seen once is seen for good, until the text is rewritten.",
      body: (
        <>
          The flag is kept in this browser, per section and per <b>version</b>: a rewritten tutorial shows again.
        </>
      ),
      art: DotsArt,
      artLabel: "Three dots, the last one lit: the last screen.",
    },
  ],
};
