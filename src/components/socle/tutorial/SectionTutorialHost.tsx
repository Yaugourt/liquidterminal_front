"use client";

import dynamic from "next/dynamic";
import { useSectionTutorials } from "@/store/use-section-tutorials";

// The dialog and its drawings are only needed once a tutorial opens: keep them out of the shell's first load.
const SectionTutorial = dynamic(() => import("./SectionTutorial").then((m) => m.SectionTutorial), { ssr: false });

/**
 * Single mount point of the tutorial dialog, in the app shell (next to the
 * welcome tour). Loads the dialog on the first request to open one.
 */
export function SectionTutorialHost() {
  const open = useSectionTutorials((s) => s.openId !== null);
  return open ? <SectionTutorial /> : null;
}
