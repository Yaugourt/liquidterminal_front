"use client";

import { useEffect, useState } from "react";
import { PageSection } from "@/components/common";
import { tutorialSeenKey, useSectionTutorials } from "@/store/use-section-tutorials";
import { TutorialButton } from "../tutorial/TutorialButton";
import { TUTORIAL_PREVIEW_IDS, tutorialFor } from "../tutorial/tutorials";
import { DemoGroup } from "./DemoGroup";

const button =
  "focus-ring inline-flex h-9 items-center justify-center rounded-control border border-border-strong px-3.5 text-[13px] font-medium text-text-secondary hover:text-text-primary";

/**
 * Block of the demo page for the section tutorial: the "?" button, the flag
 * of this browser, and the two controls that make it testable (forget the flag,
 * or forget it and open as on a first visit). The three screens are the demo
 * tutorial (`demo/demo-tutorial.tsx`); the Perpetuals one is in the registry and
 * shows only once that section is rebuilt.
 */
export function TutorialBlock() {
  const content = tutorialFor("demo");
  const seen = useSectionTutorials((s) => (content ? s.seen[tutorialSeenKey("demo", content.version)] === true : false));
  const open = useSectionTutorials((s) => s.open);
  const clearSeen = useSectionTutorials((s) => s.clearSeen);
  // The flag lives in the browser: read it after mount, so the server HTML and the first client render agree.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <PageSection title="Tutorial" className="space-y-8">
      <DemoGroup title="First visit, then the question mark (three demo screens; this page opens it by itself once per browser)">
        <div className="flex flex-wrap items-center gap-3">
          <TutorialButton sectionId="demo" />
          <button type="button" className={button} onClick={() => open("demo")}>
            Open the demo tutorial
          </button>
          <button type="button" className={button} onClick={() => clearSeen("demo")}>
            Reset the seen flag
          </button>
          <button
            type="button"
            className={button}
            onClick={() => {
              clearSeen("demo");
              open("demo");
            }}
          >
            Reset and open, as on a first visit
          </button>
          {TUTORIAL_PREVIEW_IDS.map((id) => (
            <button key={id} type="button" className={button} onClick={() => open(id)}>
              Preview the {tutorialFor(id)?.kicker} tutorial (not live: the section is not rebuilt)
            </button>
          ))}
          <span data-demo="tutorial-flag" className="mono text-[12px] text-text-tertiary">
            {mounted ? (seen ? `seen: demo@${content?.version}` : "not seen in this browser") : ""}
          </span>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-[13px] leading-5 text-text-secondary">
          <li>It opens by itself on the first visit of a section, once per browser and version, and every ? button reopens it from the first screen.</li>
          <li>Escape, Skip, the close button and Done all count as seen. The arrow keys change screen; Tab stays inside; the focus goes back to the ? button.</li>
          <li>It waits for any other dialog, for the welcome tour (shown first, on the first visit of the site) and for Privy&apos;s window. It never opens on a Report or on a Capture link.</li>
          <li>A legacy section has no tutorial and no ? button. The Perpetuals tutorial (5 screens) is written and waits for that section to be rebuilt.</li>
        </ul>
      </DemoGroup>
    </PageSection>
  );
}
